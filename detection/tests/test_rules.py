"""Convierte cada regla Sigma a SQLite y la ejecuta contra eventos sintéticos.

Las fechas son ficticias: el incidente no trae hora absoluta.
"""
import json
import re
import sqlite3
import unittest
from datetime import datetime, timedelta
from pathlib import Path

from sigma.backends.splunk import SplunkBackend
from sigma.backends.sqlite import sqliteBackend
from sigma.collection import SigmaCollection

TESTS = Path(__file__).parent
RULES = TESTS.parent / "sigma"
START = datetime(2000, 1, 1)
# Columnas que una regla puede consultar aunque el evento no las traiga.
COLUMNS = {"errorCode", "eventTime", "eventSource", "eventName", "cs-uri-query", "userIdentity.type",
           "userIdentity.arn", "requestParameters.policyArn", "requestParameters.bucketName"}


def flatten(value, prefix=""):
    flat = {}
    for key, item in value.items():
        if isinstance(item, dict):
            flat.update(flatten(item, f"{prefix}{key}."))
        else:
            flat[prefix + key] = item
    return flat


def convert(rule_file, *base_rules):
    """Una correlación necesita también las reglas a las que hace referencia."""
    rules = SigmaCollection.load_ruleset([RULES / name for name in (*base_rules, rule_file)])
    queries = sqliteBackend(timestamp_field="eventTime").convert(rules)
    assert len(queries) == 1, f"{rule_file}: se esperaba una consulta y hay {len(queries)}"
    return queries[0]


def matches(query, events):
    rows = [flatten(event) for event in events]
    columns = sorted(COLUMNS.union(*rows))
    db = sqlite3.connect(":memory:")
    db.create_function("REGEXP", 2, lambda pattern, text: text is not None and bool(re.search(pattern, text)))
    db.execute("CREATE TABLE logs ({})".format(", ".join(f'"{name}"' for name in columns)))
    db.executemany("INSERT INTO logs VALUES ({})".format(", ".join("?" * len(columns))),
                   [[row.get(name) for name in columns] for row in rows])
    found = db.execute(query).fetchall()
    db.close()
    return bool(found)


def s3_events(stream):
    for i in range(stream["count"]):
        offset = stream.get("start", 0) + stream["seconds"] * i / stream["count"]
        event = {
            "eventTime": (START + timedelta(seconds=int(offset))).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "eventSource": "s3.amazonaws.com",
            "eventName": stream.get("eventName", "GetObject"),
            "userIdentity": {"type": stream.get("type", "IAMUser"),
                             "arn": "arn:aws:iam::111122223333:user/" + stream.get("user", "svc-monitoring")},
            "requestParameters": {"bucketName": stream.get("bucket", "fleetpay-prod-drivers"), "key": f"example/{i}"},
        }
        if "errorCode" in stream:
            event["errorCode"] = stream["errorCode"]
        yield event


class SigmaRules(unittest.TestCase):
    def expect(self, rule_file, case, result):
        print(f"  {rule_file}: {'coincide   ' if result else 'no coincide'} {case['case']}", flush=True)
        self.assertEqual(case["expect"], result)

    def check_lines(self, rule_file, events_file):
        query = convert(rule_file)
        lines = (TESTS / "events" / events_file).read_text(encoding="utf-8").splitlines()
        cases = [json.loads(line) for line in lines if line]
        self.assertEqual({True, False}, {case["expect"] for case in cases}, "faltan casos positivos o negativos")
        for case in cases:
            with self.subTest(case["case"]):
                self.expect(rule_file, case, matches(query, [case["event"]]))

    def test_admin_policy_at_night(self):
        self.check_lines("aws_iam_admin_policy_attached_at_night.yml", "admin_policy_night.jsonl")

    def test_delete_trail(self):
        self.check_lines("aws_cloudtrail_delete_trail_attempt.yml", "delete_trail.jsonl")

    def test_sql_injection(self):
        self.check_lines("app_sql_injection_query_parameters.yml", "sql_injection.jsonl")

    def test_s3_mass_download(self):
        rule_file = "aws_s3_mass_getobject_same_user_bucket.yml"
        query = convert(rule_file, "aws_s3_getobject_iam_user.yml")
        for case in json.loads((TESTS / "events/s3_mass_download.json").read_text(encoding="utf-8")):
            events = [event for stream in case["streams"] for event in s3_events(stream)]
            with self.subTest(case["case"]):
                self.expect(rule_file, case, matches(query, events))

    def test_splunk_backend_loses_the_hour(self):
        """Límite conocido: si esta prueba falla, Splunk ya admite "hour" y sobra la consulta manual."""
        rule = SigmaCollection.from_yaml((RULES / "aws_iam_admin_policy_attached_at_night.yml").read_text())
        self.assertIn("eventTime IN (0, 1, 2, 3, 4, 5)", SplunkBackend().convert(rule)[0])


if __name__ == "__main__":
    unittest.main()
