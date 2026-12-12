"""Run against a fresh local exhibition workspace. Never print document content."""

import argparse
import os

from sdk import AgentPermit


def demonstrate(base_url, password):
    with AgentPermit(base_url) as gateway:
        gateway.login("research", password)
        read = gateway.action("read_document", "project-01")
        blocked = gateway.action("export_summary", "project-01", destination="external")
        print("Assigned read:", read["decision"], read["execution"])
        print("External delivery:", blocked["decision"], blocked["execution"])
        decisions = [read["decision"], blocked["decision"]]
        for i in range(1, 13):
            receipt = gateway.action("read_document", f"project-{i:02}", records=3)
            if receipt["decision"] != "ALLOW":
                print("Burst:", receipt["decision"], receipt["execution"])
                decisions.append(receipt["decision"])
                break
        return decisions


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    demonstrate(args.url, os.environ["AGENTPERMIT_DEMO_PASSWORD"])
