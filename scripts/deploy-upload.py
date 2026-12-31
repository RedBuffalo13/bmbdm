"""Deployment upload for the bmbdm deathmatch server.

Reads credentials from docs/creds/server.cred (never printed or embedded in
remote commands), pins the SSH host key by SHA-256 fingerprint, uploads the
packaged archive with retries, verifies SHA-256 on both sides, then swaps
/opt/bmbdm keeping a timestamped backup of the previous version and restarts
the systemd service. Run from the repository root:

    py scripts/deploy-upload.py [path-to-archive]

Requires paramiko in the system Python (`py -m pip install paramiko`).
"""
import base64
import hashlib
import os
import sys
import time

import paramiko

PINNED_HOST_KEY_SHA256 = "DnBM0BxsRCkMUviK2EPobqdENSwtZ05Dbv7VrCtw71w"
DEFAULT_ARCHIVE = "tmp/deploy/bmbdm-deploy.tar.gz"
REMOTE_TMP = "/root/bmbdm-deploy.tar.gz.new"
UPLOAD_ATTEMPTS = 3
HEALTH_ATTEMPTS = 5


def read_credentials(path="docs/creds/server.cred"):
    creds = {}
    for line in open(path, encoding="utf8").read().strip().splitlines():
        key, _, value = line.partition(":")
        creds[key.strip()] = value.strip()
    for required in ("address", "usr", "pass"):
        if not creds.get(required):
            raise SystemExit(f"credential file is missing {required!r}")
    return creds


def connect(creds):
    transport = paramiko.Transport(creds["address"])
    transport.start_client(timeout=20)
    host_key = transport.get_remote_server_key()
    digest = hashlib.sha256(host_key.asbytes()).digest()
    presented = base64.b64encode(digest).decode().rstrip("=")
    if presented != PINNED_HOST_KEY_SHA256:
        print(f"HOST KEY MISMATCH: presented sha256:{presented}")
        print("pinned expectation is sha256:" + PINNED_HOST_KEY_SHA256)
        print("aborting: possible MITM or server reinstallation; update the pin only after verifying out-of-band")
        raise SystemExit(2)
    key_path = "docs/creds/server_ed25519"
    if os.path.exists(key_path):
        key = paramiko.Ed25519Key.from_private_key_file(key_path)
        transport.auth_publickey(creds["usr"], key)
        method = "key"
    else:
        transport.auth_password(creds["usr"], creds["pass"])
        method = "password"
    if not transport.is_authenticated():
        raise SystemExit("authentication failed")
    print(f"host key pinned fingerprint matches; authenticated ({method})")
    return transport


def run(transport, cmd):
    chan = transport.open_session()
    chan.settimeout(120)
    chan.exec_command(cmd)
    out = chan.makefile("r").read().decode()
    err = chan.makefile_stderr("r").read().decode()
    code = chan.recv_exit_status()
    return code, out.strip(), err.strip()


def upload_with_retry(transport, local_path, remote_path):
    for attempt in range(1, UPLOAD_ATTEMPTS + 1):
        try:
            sftp = paramiko.SFTPClient.from_transport(transport)
            start = time.time()
            sftp.put(local_path, remote_path)
            sftp.close()
            print(f"upload done in {time.time() - start:.1f}s (attempt {attempt})")
            return
        except Exception as error:  # network path is documented as lossy; retry whole upload
            print(f"upload attempt {attempt} failed: {type(error).__name__}")
            time.sleep(2)
    raise SystemExit("upload failed after all attempts")


def main():
    archive = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_ARCHIVE
    local_sha = hashlib.sha256(open(archive, "rb").read()).hexdigest()
    print(f"archive: {archive}")
    print(f"local sha256: {local_sha}")

    creds = read_credentials()
    transport = connect(creds)
    try:
        upload_with_retry(transport, archive, REMOTE_TMP)
        upload_with_retry(transport, "scripts/bmbdm-deathmatch.service", "/root/bmbdm-deathmatch.service.new")

        code, remote_sha, _ = run(transport, f"sha256sum {REMOTE_TMP} | cut -d' ' -f1")
        if remote_sha != local_sha:
            raise SystemExit(f"SHA MISMATCH after upload: remote {remote_sha}")
        print("remote sha256 matches")

        ts = time.strftime("%Y%m%d-%H%M%S")
        swap = (
            "systemctl stop bmbdm-deathmatch.service && "
            f"(test -d /opt/bmbdm && mv /opt/bmbdm /opt/bmbdm-prev-{ts} || true) && "
            "mkdir -p /opt/bmbdm && "
            f"tar -xzf {REMOTE_TMP} -C /opt/bmbdm --strip-components=1 && "
            f"rm -f {REMOTE_TMP} && "
            "chown -R bmbdm:bmbdm /opt/bmbdm && "
            "if ! cmp -s /root/bmbdm-deathmatch.service.new /etc/systemd/system/bmbdm-deathmatch.service; then "
            "cp /root/bmbdm-deathmatch.service.new /etc/systemd/system/bmbdm-deathmatch.service && "
            "systemctl daemon-reload && echo unit-updated; "
            "fi && rm -f /root/bmbdm-deathmatch.service.new && "
            "systemctl start bmbdm-deathmatch.service"
        )
        code, _, err = run(transport, swap)
        if code != 0:
            raise SystemExit(f"SWAP FAILED ({code}): {err[:300]}")
        print(f"swap done; previous version kept at /opt/bmbdm-prev-{ts}")

        for attempt in range(1, HEALTH_ATTEMPTS + 1):
            time.sleep(2)
            code, health, _ = run(transport, "curl -s --max-time 5 http://127.0.0.1/health")
            if '"ok":true' in health:
                print(f"loopback health: {health[:160]}")
                break
            print(f"health attempt {attempt} not ready")
        else:
            raise SystemExit("service did not become healthy; inspect: journalctl -u bmbdm-deathmatch.service -n 100")

        code, active, _ = run(transport, "systemctl is-active bmbdm-deathmatch.service")
        print(f"service: {active}")
        if active != "active":
            raise SystemExit("service is not active after restart")
    finally:
        transport.close()
    print("deployment complete")


if __name__ == "__main__":
    main()
