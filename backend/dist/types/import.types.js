"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DATA_SOURCES = exports.CRM_STATUSES = exports.CRM_FIELDS = void 0;
exports.CRM_FIELDS = [
    "created_at",
    "name",
    "email",
    "country_code",
    "mobile_without_country_code",
    "company",
    "city",
    "state",
    "country",
    "lead_owner",
    "crm_status",
    "crm_note",
    "data_source",
    "possession_time",
    "description",
];
exports.CRM_STATUSES = [
    "GOOD_LEAD_FOLLOW_UP",
    "DID_NOT_CONNECT",
    "BAD_LEAD",
    "SALE_DONE",
];
exports.DATA_SOURCES = [
    "leads_on_demand",
    "meridian_tower",
    "eden_park",
    "varah_swamy",
    "sarjapur_plots",
];
