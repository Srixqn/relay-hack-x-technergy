# Team Crackers

## Team Members
Add the names of all team members here.

## Subsystem
Brand Research: inspect a brand's own website for visible identity clues and surface public Facebook posts showing what brands are posting about current topics.

## Technologies Used
JavaScript. Planned: React, Vite, Google Trends RSS, a server-side website fetcher, and an Apify public Facebook search Actor.

## Features Implemented
First data-core slice: normalize and aggregate public Page post evidence, and extract observable brand identity details from supplied HTML/CSS in submissions/team-crackers/brand-research/src/brandResearch.js.

## How to Run
This slice contains pure JavaScript helpers only. There is no app shell or package manifest yet. See brand-research/README.md for current scope and next steps.

## Limitations and Future Improvements
Live website fetching, trend discovery, Facebook search, the UI, and optional AI style interpretation are not connected yet. The subsystem is not runnable end to end yet. Search coverage and website CSS extraction can be incomplete.
