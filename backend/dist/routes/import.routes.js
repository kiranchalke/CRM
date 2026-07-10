"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.importRouter = void 0;
const express_1 = require("express");
const import_controller_1 = require("../controllers/import.controller");
const upload_middleware_1 = require("../middlewares/upload.middleware");
const async_handler_1 = require("../utils/async-handler");
exports.importRouter = (0, express_1.Router)();
exports.importRouter.post("/", upload_middleware_1.csvUpload, (0, async_handler_1.asyncHandler)(import_controller_1.importCsvController));
