"""Package only tracked product inputs and reviewed documentation."""
import hashlib
import shutil
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile

from scripts.public_release import GUARD, ROOT, verify_exhibition

OUT = ROOT / "instance/distribution/v2.0.3"
NAME = "AgentPermit-AI-2.0.3-Windows.zip"


def build():
    verify_exhibition()
    OUT.mkdir(parents=True, exist_ok=True)
    evidence = "docs/evidence/engineering/"
    files = set(subprocess.check_output(["git", "ls-files", "-z", "--", "app", "sdk", "web/public", "deploy/model"], cwd=ROOT).decode().split("\0")) - {""}
    files.update({"Setup-AgentPermit.cmd", "Start-AgentPermit.cmd", "requirements.txt", "scripts/start-exhibition.ps1",
                  "scripts/prepare_workspace.py", "scripts/public_release.py", "deploy/agentpermit-guard.zip",
                  "LICENSE", "THIRD-PARTY-NOTICES.md", "docs/team-demo.md", "docs/install.md", "docs/distribution.md", *(evidence+n for n in ("integrity.json","release-v4.json","effectiveness.json")),
                  "artifacts/metrics.json"})
    with ZipFile(ROOT/"deploy/agentpermit-guard.zip") as guard:
        if sorted(guard.namelist()) != sorted(GUARD):
            raise ValueError("Unexpected files in the embedded Guard archive.")
        for name in GUARD:
            source = (ROOT / "extensions/guard" / name).read_text(encoding="utf-8")
            if guard.read(name).decode("utf-8").replace("\r\n", "\n") != source:
                raise ValueError(f"Embedded Guard source mismatch: {name}")
    with ZipFile(OUT/NAME, "w", ZIP_DEFLATED) as archive:
        for name in sorted(files):
            archive.write(ROOT/name, "AgentPermit-AI/"+name)
    shutil.copyfile(ROOT/"deploy/agentpermit-guard.zip", OUT/"agentpermit-guard.zip")
    with ZipFile(OUT/"agentpermit-guard.zip", "a", ZIP_DEFLATED) as guard_release:
        guard_release.write(ROOT/"LICENSE", "LICENSE")
    (OUT/"SHA256SUMS.txt").write_text("".join(hashlib.sha256((OUT/n).read_bytes()).hexdigest()+"  "+n+"\n" for n in (NAME,"agentpermit-guard.zip")), encoding="ascii")
    print(OUT)


if __name__ == "__main__":
    build()
