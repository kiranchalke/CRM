"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.importCsvController = importCsvController;
const import_service_1 = require("../services/import.service");
const app_error_1 = require("../utils/app-error");
const importService = new import_service_1.ImportService();
function getUploadedCsvFile(req) {
    const files = req.files;
    return files?.csv?.[0] ?? files?.file?.[0] ?? req.file;
}
async function importCsvController(req, res) {
    const file = getUploadedCsvFile(req);
    if (!file) {
        throw new app_error_1.AppError(400, "CSV file is required", "CSV_FILE_REQUIRED");
    }
    const result = await importService.importCsv(file.buffer);
    return res.json(result);
}
