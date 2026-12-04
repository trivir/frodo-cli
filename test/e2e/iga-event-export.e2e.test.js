/** See test/e2e/README.md for how to write and record e2e tests. */

/*
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event export -Nxi 2dd3656c-c46d-4254-9959-91179227ed3e -D testEventExportDir1
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event export --event-id 2dd3656c-c46d-4254-9959-91179227ed3e --no-deps -f testEventExportFile1.json
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event export --no-metadata -a --directory testEventExportDir2
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event export --all --no-deps --file testEventExportFile2.json 
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event export -xNAD testEventExportDir3
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event export --all-separate --no-deps -D testEventExportDir4
 */
import { getEnv, testExport } from './utils/TestUtils';
import { iga_connection as ic } from './utils/TestConfig';

process.env['FRODO_MOCK'] = '1';
const igaEnv = getEnv(ic);

const type = 'event';

describe(`frodo iga event export`, () => {
  test(`"frodo iga event export -i 2dd3656c-c46d-4254-9959-91179227ed3e": should export event 'test_events_1' with extracted scripts and no metadata`, async () => {
    const exportDirectory = "testEventExportDir1";
    const CMD = `frodo iga event export -Nxi 2dd3656c-c46d-4254-9959-91179227ed3e -D ${exportDirectory}`;
    await testExport(CMD, igaEnv, type, undefined, exportDirectory, false, true);
  });

  test(`"frodo iga event export --event-id 2dd3656c-c46d-4254-9959-91179227ed3e --no-deps -f testEventExportFile1.json": should export event 'test_events_1' with no coordinates and no dependencies`, async () => {
    const exportFile = 'testEventExportFile1.json';
    const CMD = `frodo iga event export --event-id 2dd3656c-c46d-4254-9959-91179227ed3e --no-deps -f ${exportFile}`;
    await testExport(CMD, igaEnv, type, exportFile, undefined, true, true);
  });

  test(`"frodo iga event export --no-metadata -a --directory testEventExportDir2": should export all events with no metadata`, async () => {
    const exportFile = 'allEvents.event.json';
    const exportDirectory = "testEventExportDir2";
    const CMD = `frodo iga event export --no-metadata -a --directory ${exportDirectory}`;
    await testExport(CMD, igaEnv, type, exportFile, exportDirectory, false, true);
  });

  test(`"frodo iga event export --all --no-deps --file testEventExportFile2.json": should export all events including non-mutable ones with no dependencies`, async () => {
    const exportFile = 'testEventExportFile2.json';
    const CMD = `frodo iga event export --all --no-deps --file ${exportFile}`;
    await testExport(CMD, igaEnv, type, exportFile, undefined, true, true);
  });

  test(`"frodo iga event export -xNAD testEventExportDir3": should export all events separately with no metadata`, async () => {
    const exportDirectory = "testEventExportDir3";
    const CMD = `frodo iga event export -xNAD ${exportDirectory}`;
    await testExport(CMD, igaEnv, type, undefined, exportDirectory, false, true);
  });

  test(`"frodo iga event export --all-separate --no-deps -D testEventExportDir4": should export all events separately including non-mutable ones with no dependencies`, async () => {
    const exportDirectory = "testEventExportDir4";
    const CMD = `frodo iga event export --all-separate --no-deps -D ${exportDirectory}`;
    await testExport(CMD, igaEnv, type, undefined, exportDirectory, true, true);
  });
});
