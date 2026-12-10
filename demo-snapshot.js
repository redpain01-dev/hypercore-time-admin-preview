globalThis.HYPERCORE_DEMO = {
  "schemaVersion": 1,
  "synthetic": true,
  "organizationName": "가상 바다의원",
  "branchName": "항구점",
  "day": "2026-12-10",
  "timezone": "Asia/Seoul",
  "brandScope": "demo-org-harbor/demo-employer-harbor/demo-branch-harbor",
  "brand": {
    "accent": "#55CFC2",
    "logoPng": null
  },
  "employees": [
    {
      "id": "harbor-01",
      "name": "한가람",
      "department": "검진실",
      "status": "CLOCKED_OUT",
      "events": [
        {
          "kind": "CLOCK_IN",
          "at": "2026-12-09T23:50:00Z",
          "review": false
        },
        {
          "kind": "BREAK_START",
          "at": "2026-12-10T03:00:00Z",
          "review": false
        },
        {
          "kind": "BREAK_END",
          "at": "2026-12-10T04:00:00Z",
          "review": false
        },
        {
          "kind": "CLOCK_OUT",
          "at": "2026-12-10T09:30:00Z",
          "review": false
        }
      ]
    },
    {
      "id": "harbor-02",
      "name": "박하늘",
      "department": "외래",
      "status": "WORKING",
      "events": [
        {
          "kind": "CLOCK_IN",
          "at": "2026-12-10T00:00:00Z",
          "review": false
        }
      ]
    },
    {
      "id": "harbor-03",
      "name": "유다온",
      "department": "내시경실",
      "status": "ON_BREAK",
      "events": [
        {
          "kind": "CLOCK_IN",
          "at": "2026-12-10T00:10:00Z",
          "review": false
        },
        {
          "kind": "BREAK_START",
          "at": "2026-12-10T09:05:00Z",
          "review": false
        }
      ]
    },
    {
      "id": "harbor-04",
      "name": "송여울",
      "department": "원무과",
      "status": "NO_RECORD",
      "events": []
    },
    {
      "id": "harbor-05",
      "name": "윤노을",
      "department": "회복실",
      "status": "REVIEW",
      "events": [
        {
          "kind": "CLOCK_IN",
          "at": "2026-12-10T01:00:00Z",
          "review": false
        },
        {
          "kind": "CLOCK_IN",
          "at": "2026-12-10T01:01:00Z",
          "review": true
        }
      ]
    }
  ]
};
