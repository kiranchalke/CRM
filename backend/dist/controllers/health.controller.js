"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthController = healthController;
function healthController(_req, res) {
    res.json({
        status: "ok",
        service: "groweasy-csv-importer",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
    });
}
