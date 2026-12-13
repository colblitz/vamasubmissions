-- Migration 028: the community requests feature was dropped before launch (page, API and table).
DROP TABLE IF EXISTS community_requests;
