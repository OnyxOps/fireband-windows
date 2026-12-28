#!/usr/bin/env python3
"""Mirror the Windows Manager from the latest stable Fireband GitHub release."""

import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener

REPO = "OnyxOps/fireband-windows"
FILENAME = "Fireband-Manager-x64.exe"
STATE = Path("/var/lib/fireband-release-mirror")
MAX_BYTES = 512 * 1024 * 1024
HOSTS = {"api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"}


def check_url(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc not in HOSTS:
        raise ValueError("Unexpected download host")


class GitHubRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def open_github(url, accept):
    check_url(url)
    request = Request(url, headers={"User-Agent": "Fireband-VPS-Mirror", "Accept": accept})
    return build_opener(GitHubRedirects).open(request, timeout=60)


def digest_file(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def mirror():
    with open_github(f"https://api.github.com/repos/{REPO}/releases/latest", "application/vnd.github+json") as response:
        release = json.loads(response.read(1024 * 1024 + 1))
    tag = release["tag_name"]
    if release["draft"] or release["prerelease"] or not re.fullmatch(r"v\d+\.\d+\.\d+", tag):
        raise ValueError("Expected a published stable release")
    asset, = [entry for entry in release["assets"] if entry["name"] == FILENAME and entry["state"] == "uploaded"]
    size, digest = asset["size"], asset["digest"]
    if type(size) is not int or not 0 < size <= MAX_BYTES or not re.fullmatch(r"sha256:[a-f0-9]{64}", digest or ""):
        raise ValueError("Missing or invalid GitHub asset size or SHA-256")
    expected = digest.removeprefix("sha256:")
    url = f"https://github.com/{REPO}/releases/download/{tag}/{FILENAME}"
    if asset["browser_download_url"] != url:
        raise ValueError("Unexpected Manager asset URL")

    target = STATE / FILENAME
    if target.is_file() and target.stat().st_size == size and digest_file(target) == expected:
        print(f"{tag} already mirrored")
        return

    with tempfile.NamedTemporaryFile(dir=STATE, prefix=".incoming-", delete=False) as temporary:
        staged = Path(temporary.name)
        written = 0
        sha256 = hashlib.sha256()
        try:
            with open_github(url, "application/octet-stream") as response:
                while chunk := response.read(1024 * 1024):
                    written += len(chunk)
                    if written > size:
                        raise ValueError("Download exceeded the published asset size")
                    sha256.update(chunk)
                    temporary.write(chunk)
            if written != size or sha256.hexdigest() != expected:
                raise ValueError("Download did not match GitHub's asset digest")
            temporary.flush()
            os.fsync(temporary.fileno())
            temporary.close()
            staged.chmod(0o644)
            staged.replace(target)
        finally:
            staged.unlink(missing_ok=True)
    print(f"Mirrored {tag}: {written} bytes, {expected}")


if __name__ == "__main__":
    mirror()
