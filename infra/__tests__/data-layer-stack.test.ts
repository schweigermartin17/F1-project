import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";

import { DataLayerStack } from "../lib/data-layer-stack.js";

const ARCHIVE_PREFIX = "raw/sessions/";

interface LifecycleRule {
  Id?: string;
  Prefix?: string;
  Status?: string;
  ExpirationInDays?: number;
  ExpirationDate?: string;
  Transitions?: Array<{ StorageClass: string; TransitionInDays?: number }>;
  NoncurrentVersionExpiration?: { NoncurrentDays: number };
}

function lifecycleRules(): LifecycleRule[] {
  const app = new App();
  const stack = new DataLayerStack(app, "TestDataLayer", {
    env: { account: "111111111111", region: "eu-central-1" },
  });
  const buckets = Template.fromStack(stack).findResources("AWS::S3::Bucket");
  const [bucket] = Object.values(buckets);
  return (bucket?.Properties?.LifecycleConfiguration?.Rules ?? []) as LifecycleRule[];
}

/** A rule reaches the archive if its prefix is the archive, a parent of it, or a child of it. */
function coversArchive(rule: LifecycleRule): boolean {
  const prefix = rule.Prefix ?? "";
  return prefix.startsWith(ARCHIVE_PREFIX) || ARCHIVE_PREFIX.startsWith(prefix);
}

describe("DataLayerStack — the bucket is the only copy of the raw archive (spec 020)", () => {
  it("is retained on stack destroy and versioned", () => {
    const app = new App();
    const stack = new DataLayerStack(app, "TestDataLayer", {
      env: { account: "111111111111", region: "eu-central-1" },
    });
    const t = Template.fromStack(stack);
    t.hasResource("AWS::S3::Bucket", { DeletionPolicy: "Retain", UpdateReplacePolicy: "Retain" });
    t.hasResourceProperties("AWS::S3::Bucket", { VersioningConfiguration: { Status: "Enabled" } });
  });

  it("never expires current objects under raw/sessions/", () => {
    const offenders = lifecycleRules()
      .filter(coversArchive)
      .filter((r) => r.ExpirationInDays !== undefined || r.ExpirationDate !== undefined)
      .map((r) => r.Id);
    expect(offenders).toEqual([]);
  });

  it("only moves the archive to a storage class with millisecond access", () => {
    // Glacier-type classes need a restore before a GET; replay and evaluation read on demand.
    const instantAccess = new Set([
      "STANDARD_IA",
      "ONEZONE_IA",
      "INTELLIGENT_TIERING",
      "GLACIER_IR",
    ]);
    const classes = lifecycleRules()
      .filter(coversArchive)
      .flatMap((r) => r.Transitions ?? [])
      .map((tr) => tr.StorageClass);
    expect(classes.filter((c) => !instantAccess.has(c))).toEqual([]);
  });

  it("still expires scratch objects under _tmp/", () => {
    const tmp = lifecycleRules().find((r) => r.Prefix === "_tmp/");
    expect(tmp?.ExpirationInDays).toBe(1);
  });
});
