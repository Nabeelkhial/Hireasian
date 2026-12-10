"""Six public job feeds: one recorded-shape sample each, fetched through a mock transport."""

import json

import httpx
import pytest

from hireasian_ingestion.adapters import BoardRef, get_adapter

TT = (
    '<?xml version="1.0"?><rss xmlns:tt="https://teamtailor.com/locations"><channel><item>'
    "<title>Engineer</title><description>&lt;p&gt;Build things&lt;/p&gt;</description>"
    "<link>https://acme.teamtailor.com/jobs/1-engineer</link><remoteStatus>hybrid</remoteStatus><guid>g1</guid>"
    "<tt:locations><tt:location><tt:city>Lyon</tt:city><tt:country>France</tt:country></tt:location></tt:locations>"
    "</item></channel></rss>"
)
JZ = (
    "<jobs><job><id><![CDATA[job_1]]></id><status>Open</status><title>QA Lead</title>"
    "<url>https://acme.applytojob.com/apply/x/QA</url><city>Karachi</city><country>Pakistan</country>"
    "<description><![CDATA[<p>Test</p>]]></description></job>"
    "<job><id>job_2</id><status>Closed</status><title>Old</title><url>https://acme.applytojob.com/apply/y</url></job></jobs>"
)
CASES = {
    "recruitee": ({"offers": [{"id": 1, "title": "Engineer", "careers_url": "https://acme.recruitee.com/o/eng",
                               "location": "Warsaw, Poland", "description": "<p>Build</p>"}]}, "Warsaw, Poland"),
    "breezy": ([{"id": "b1", "name": "Engineer", "url": "https://acme.breezy.hr/p/b1",
                 "location": {"name": "Toronto, ON", "is_remote": True}}], "Toronto, ON, Remote"),
    "pinpoint": ({"data": [{"id": "7", "title": "Engineer", "url": "https://acme.pinpointhq.com/en/postings/7",
                            "location": {"name": "Belfast"}, "workplace_type": "onsite", "description": "<p>x</p>"}]},
                 "Belfast"),
    "rippling": ([{"uuid": "u1", "name": "Engineer", "url": "https://ats.rippling.com/acme/jobs/u1",
                   "workLocation": {"label": "Lake Mary, FL"}}], "Lake Mary, FL"),
    "teamtailor": (TT, "Lyon, France, Remote"),
    "jazzhr": (JZ, "Karachi, Pakistan"),
}


@pytest.mark.parametrize("provider", sorted(CASES))
def test_feed_adapter_parses_one_open_job(provider):
    body, location = CASES[provider]
    text = body if isinstance(body, str) else json.dumps(body)
    client = httpx.Client(transport=httpx.MockTransport(lambda req: httpx.Response(200, text=text)))
    adapter = get_adapter(provider)
    adapter._client = client
    jobs = adapter.fetch_normalized(BoardRef(provider, "acme", "Acme"))
    assert len(jobs) == 1  # JazzHR's closed job is dropped
    job = jobs[0]
    assert job.source == provider and job.company_name == "Acme" and job.location == location
    assert job.apply_url.startswith("https://") and job.external_id.startswith("acme:")


def test_feed_adapter_rejects_path_tricks_in_board_id():
    with pytest.raises(ValueError):
        get_adapter("recruitee").fetch_normalized(BoardRef("recruitee", "../admin", "x"))
