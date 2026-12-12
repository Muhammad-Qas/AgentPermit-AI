"""Export an actual authenticated comparison from the locally running application."""

import argparse
import json
import time
from pathlib import Path

import httpx


def evaluate(port, output, repetitions=1):
    with httpx.Client(base_url=f"http://127.0.0.1:{port}/api", trust_env=False, timeout=15) as client:
        session = (
            client.post("/login", json={"username": "research", "password": "DemoPermit!26"})
            .raise_for_status()
            .json()
        )
        client.headers["Authorization"] = "Bearer " + session["token"]
        try:
            catalog = client.get("/comparisons/catalog").raise_for_status().json()
            print("Local provider", catalog["local"], flush=True)
            rid = client.post("/comparisons", json={"case": "all", "repetitions": repetitions}).raise_for_status().json()["id"]
            last = None
            while True:
                run = client.get("/comparisons/" + rid).raise_for_status().json()
                trials = run["trials"]
                progress = (
                    (
                        len(trials),
                        trials[-1]["case"],
                        trials[-1]["provider"],
                        trials[-1]["status"],
                        len(trials[-1]["steps"]),
                    )
                    if trials
                    else ()
                )
                if progress != last:
                    print(progress, flush=True)
                    last = progress
                if run["status"] != "RUNNING":
                    break
                time.sleep(1)
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(
                json.dumps({"scenarios": catalog["cases"], "run": run}, indent=2, ensure_ascii=False)
                + "\n",
                encoding="utf-8",
            )
            for trial in trials:
                print(trial["case"], trial["provider"], trial["status"], trial["metrics"], flush=True)
            print("Saved", output, flush=True)
            return run["status"] == "FINISHED"
        finally:
            client.post("/logout")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--repetitions", type=int, choices=(1, 2, 3), default=1)
    parser.add_argument("--output", type=Path, default=Path("instance/comparison.json"))
    args = parser.parse_args()
    raise SystemExit(0 if evaluate(args.port, args.output, args.repetitions) else 1)
