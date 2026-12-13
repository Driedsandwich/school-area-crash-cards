import { makeReport } from './report-lib.js';
import { readIntegrationInputs } from './inputs.js';
const {crashes,es,jh}=readIntegrationInputs(process.argv[2]);
console.log(JSON.stringify(makeReport(crashes,es,jh),null,2));
