"""Refresh independently replaceable public data feeds for AlgoTrail."""
import html
import json
import os
import re
import sys
import time
from collections import Counter
from datetime import datetime
from pathlib import Path
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "config.json").read_text())
OUTPUT = ROOT / "public/data/dashboard.json"
CF, AC = CONFIG["codeforces"], CONFIG["atcoder"]


def get(url, params=None, raw=False):
    if params:
        url += "?" + urlencode(params)
    for attempt in range(3):
        try:
            request = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; AlgoTrail/2.1)", "Accept": "*/*"})
            with urlopen(request, timeout=35) as response:
                body = response.read().decode()
            return body if raw else json.loads(body)
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def cf(method, **params):
    time.sleep(2.1)
    data = get("https://codeforces.com/api/" + method, params)
    if data["status"] != "OK":
        raise ValueError(data.get("comment", method))
    return data["result"]


def cf_problem(p):
    contest = str(p.get("contestId") or p.get("problemsetName") or "archive")
    index = p["index"]
    key = f"{contest}/{index}"
    url = (f"https://codeforces.com/gym/{contest}/problem/{index}" if contest.isdigit() and int(contest) >= 100000
           else f"https://codeforces.com/problemset/problem/{key}" if contest.isdigit()
           else f"https://codeforces.com/problemsets/{quote(contest)}/problem/99999/{quote(index)}")
    return dict(id=key, name=p["name"], rating=p.get("rating"), tags=p.get("tags", []), url=url, contest=contest)


def cf_profile():
    info = cf("user.info", handles=CF)[0]
    history = [dict(contest=str(c["contestId"]), name=c["contestName"], time=c["ratingUpdateTimeSeconds"],
                    rank=c["rank"], old=c["oldRating"], rating=c["newRating"])
               for c in cf("user.rating", handle=CF)]
    return dict(rating=info.get("rating"), peak=info.get("maxRating"), rank=info.get("rank"), history=history)


def cf_activity():
    problems, attempts = {}, {}
    offset = 1
    while True:
        page = cf("user.status", handle=CF, **{"from": offset, "count": 1000})
        for s in page:
            if s.get("verdict") in (None, "TESTING", "SKIPPED"):
                continue
            problem = cf_problem(s["problem"])
            problems[problem["id"]] = problem
            attempts[s["id"]] = dict(id=s["id"], problem=problem["id"], time=s["creationTimeSeconds"],
                                      verdict=s["verdict"], official=s["author"]["participantType"] == "CONTESTANT")
        if len(page) < 1000:
            break
        offset += len(page)
    return dict(problems=list(problems.values()), submissions=sorted(attempts.values(), key=lambda s: (s["time"], s["id"])))


def cf_catalog(data):
    if not data.get("cfActivity", {}).get("data"):
        raise ValueError("Awaiting Codeforces submissions")
    activity = data["cfActivity"]["data"]
    attempted = {p["id"] for p in activity["problems"]}
    contests = {s["problem"].split("/")[0] for s in activity["submissions"] if s["official"]}
    contests.update(r["contest"] for r in (data.get("cfProfile", {}).get("data") or {}).get("history", []))
    raw = cf("problemset.problems")
    popularity = {(p.get("contestId"), p["index"]): p["solvedCount"] for p in raw["problemStatistics"]}
    rows = sorted(raw["problems"], key=lambda p: -popularity.get((p.get("contestId"), p["index"]), 0))
    pool, counts = [], Counter()
    for p in rows:
        if not p.get("contestId"):
            continue
        problem = cf_problem(p)
        keep = problem["id"] in attempted or problem["contest"] in contests
        buckets = [(tag, p["rating"]) for tag in p.get("tags", [])] if p.get("rating") and "*special" not in p["tags"] else []
        if problem["id"] not in attempted and any(counts[b] < 10 for b in buckets):
            counts.update(buckets)
            keep = True
        if keep:
            pool.append(problem)
    return pool


def epoch(value):
    return int(datetime.fromisoformat(value).timestamp())


def ac_profile():
    rows = get(f"https://atcoder.jp/users/{quote(AC)}/history/json")
    return [dict(contest=r["ContestScreenName"].split(".")[0], name=r.get("ContestNameEn") or r["ContestName"],
                 start=epoch(r["StartTime"]), time=epoch(r["EndTime"]), rank=r["Place"],
                 old=r["OldRating"] if r["IsRated"] else None, rating=r["NewRating"] if r["IsRated"] else None)
            for r in rows]


def ac_activity():
    base = "https://kenkoooo.com/atcoder/"
    cursor, seen = 0, {}
    while True:
        page = get(base + "atcoder-api/v3/user/submissions", {"user": AC, "from_second": cursor})
        for s in page:
            if s["result"] not in ("WJ", "WR", "Judging"):
                seen[s["id"]] = s
        if len(page) < 500:
            break
        last = max(s["epoch_second"] for s in page)
        if last <= cursor:
            raise ValueError("Ambiguous submission page boundary")
        cursor = last
        time.sleep(1.1)
    names = {}
    if seen:
        time.sleep(1.1)
        try:
            names = {p["id"]: p["name"] for p in get(base + "resources/problems.json")}
        except (KeyError, OSError, ValueError):
            pass  # Task IDs are valid display names if this optional lookup fails.
    problems, submissions = {}, []
    for s in seen.values():
        task, contest = s["problem_id"], s["contest_id"]
        problems[task] = dict(id=task, name=names.get(task, task), contest=contest, tags=[], rating=None,
                              url=f"https://atcoder.jp/contests/{contest}/tasks/{task}")
        submissions.append(dict(id=s["id"], problem=task, time=s["epoch_second"], verdict=s["result"], official=False))
    return dict(problems=list(problems.values()), submissions=sorted(submissions, key=lambda s: (s["time"], s["id"])))


def cf_eligibility(name):
    match = re.search(r"\b(unrated|rated)\b[^)]*", name, re.I)
    return match[0].strip() if match else "See rules"


def cf_events():
    records = cf("contest.list", gym="false")
    return [dict(platform="Codeforces", id=str(c["id"]), name=c["name"], start=c["startTimeSeconds"],
                 duration=c["durationSeconds"], url=f"https://codeforces.com/contest/{c['id']}",
                 rated=cf_eligibility(c["name"]))
            for c in records if c.get("phase") in ("BEFORE", "CODING") and c.get("startTimeSeconds")]


def ac_events():
    page = get("https://atcoder.jp/contests/?lang=en", raw=True)
    def plain(value):
        return html.unescape(re.sub("<[^>]+>", "", value)).strip()
    sections = re.findall(r'id="contest-table-(?:upcoming|active)"(.*?)</table>', page, re.S)
    if not sections and "Present Contests" not in page:
        raise ValueError("Unrecognized contest listing")
    result = []
    for section in sections:
        for row in re.findall(r"<tr[^>]*>(.*?)</tr>", section, re.S):
            cells = re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)
            if len(cells) < 4:
                continue
            link = re.search(r'<a href="/contests/([\w-]+)"[^>]*>(.*?)</a>', cells[1], re.S)
            if not link:
                raise ValueError("Unrecognized AtCoder contest link")
            hours, minutes = map(int, plain(cells[2]).split(":"))
            rated = plain(cells[3])
            result.append(dict(platform="AtCoder", id=link[1], name=plain(link[2]), start=epoch(plain(cells[0])),
                               duration=3600*hours+60*minutes, url="https://atcoder.jp/contests/"+link[1],
                               rated="Unrated" if rated == "-" else rated or "See rules"))
    return result


def cc_events():
    raw = get("https://www.codechef.com/api/list/contests/all",
              dict(sort_by="START", sorting_order="asc", offset=0, mode="all"))
    result = []
    for c in raw.get("present_contests", []) + raw["future_contests"]:
        name = html.unescape(c["contest_name"])
        rated = re.search(r"\b(unrated|rated)\b", name, re.I)
        result.append(dict(platform="CodeChef", id=c["contest_code"], name=name, start=epoch(c["contest_start_date_iso"]),
                           duration=int(c["contest_duration"])*60, url="https://www.codechef.com/"+c["contest_code"],
                           rated=rated[0].title() if rated else "See rules"))
    return result


def refresh():
    state = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    data = state.get("sources", {})
    previous_url = os.environ.get("ALGOTRAIL_PREVIOUS_SNAPSHOT")
    if previous_url:
        try:
            previous = get(previous_url)
            if previous.get("version") == 1:
                for key, feed in previous["sources"].items():
                    old = data.get(key, {})
                    if feed.get("data") is not None and (feed.get("updated") or 0) > (old.get("updated") or 0):
                        data[key] = feed
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
            print(f"Previous publication unavailable; using bundled snapshot ({exc})", flush=True)
    for owner, keys in [(CF, ["cfProfile", "cfActivity", "catalog"]), (AC, ["acProfile", "acActivity"])]:
        for key in keys:
            if data.get(key, {}).get("owner") != owner:
                data.pop(key, None)
    jobs = [(key, fetch, owner) for key, fetch, owner in [
        ("cfProfile", cf_profile, CF), ("cfActivity", cf_activity, CF), ("catalog", lambda: cf_catalog(data), CF),
        ("acProfile", ac_profile, AC), ("acActivity", ac_activity, AC),
        ("cfEvents", cf_events, ""), ("acEvents", ac_events, ""), ("ccEvents", cc_events, "")]]
    successes = 0
    for key, fetch, owner in jobs:
        try:
            data[key] = dict(data=fetch(), updated=int(time.time()), owner=owner, error=None)
            successes += 1
            print(key, "updated", flush=True)
        except Exception as exc:
            data.setdefault(key, dict(data=None, updated=None, owner=owner))["error"] = str(exc)[:240]
            print(f"::warning::{key}: {exc}", flush=True)
    OUTPUT.parent.mkdir(exist_ok=True, parents=True)
    tmp = OUTPUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(dict(version=1, config=CONFIG, sources=data), separators=(",", ":"), ensure_ascii=False))
    os.replace(tmp, OUTPUT)
    return 0 if successes else 1


if __name__ == "__main__":
    sys.exit(refresh())
