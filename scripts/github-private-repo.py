"""Use the configured Git credential helper without printing or persisting tokens."""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

REPOSITORY = "flyflix-recovered"
EXPECTED_OWNER = "NoseyGames"

def main():
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GCM_INTERACTIVE": "never"}
    result = subprocess.run(["git", "credential", "fill"], input="protocol=https\nhost=github.com\n\n", text=True, capture_output=True, env=env)
    credential = dict(line.split("=", 1) for line in result.stdout.splitlines() if "=" in line)
    token = credential.get("password")
    if result.returncode or not token:
        raise RuntimeError("No noninteractive GitHub credential is available from the configured Git credential helper")

    def request(method, endpoint, data=None):
        payload = None if data is None else json.dumps(data).encode()
        req = urllib.request.Request("https://api.github.com" + endpoint, data=payload, method=method, headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "User-Agent": "flyflix-recovery", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=30) as response:
            return json.load(response)

    profile = request("GET", "/user")
    print(json.dumps({"authenticatedLogin": profile["login"]}))
    if profile["login"] != EXPECTED_OWNER:
        raise RuntimeError("Configured Git credential belongs to a different GitHub account")
    if "--create" not in sys.argv:
        return
    try:
        repo = request("GET", f"/repos/{EXPECTED_OWNER}/{REPOSITORY}")
    except urllib.error.HTTPError as exc:
        if exc.code != 404:
            raise
        repo = request("POST", "/user/repos", {"name": REPOSITORY, "private": True, "description": "Recovered browser-delivered Flyflix frontend with readable code, configuration, and analysis", "auto_init": False})
    if repo.get("private") is not True:
        raise RuntimeError("Repository is not private; refusing upload")
    print(json.dumps({"repository": repo["full_name"], "private": repo["private"], "url": repo["html_url"], "cloneUrl": repo["clone_url"]}))

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"GitHub operation failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
