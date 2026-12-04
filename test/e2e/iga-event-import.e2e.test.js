/** See test/e2e/README.md for how to write and record e2e tests. */

/*
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import -i 2dd3656c-c46d-4254-9959-91179227ed3e -f test/e2e/exports/all/allEvents.event.json
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import --event-id 2dd3656c-c46d-4254-9959-91179227ed3e --file test/e2e/exports/all/allEvents.event.json --no-deps
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import -f test/e2e/exports/all/allEvents.event.json --no-deps
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import -af test/e2e/exports/all/allEvents.event.json
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import --all --file test/e2e/exports/all/allEvents.event.json --no-deps
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import -AD test/e2e/exports/all-separate/cloud/global/events
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event import --all-separate --directory test/e2e/exports/all-separate/cloud/global/events --no-deps
 */
import cp from 'child_process';
import { promisify } from 'util';
import { getEnv, removeAnsiEscapeCodes } from './utils/TestUtils';
import { iga_connection as ic } from './utils/TestConfig';

const exec = promisify(cp.exec);

process.env['FRODO_MOCK'] = '1';
const igaEnv = getEnv(ic);

const allDirectory = "test/e2e/exports/all";
const allEventsFileName = "allEvents.event.json";
const allEventsExport = `${allDirectory}/${allEventsFileName}`;
const allSeparateEventsDirectory = `test/e2e/exports/all-separate/cloud/global/events`;

describe(`frodo iga event import`, () => {
  test(`"frodo iga event import -i 2dd3656c-c46d-4254-9959-91179227ed3e -f ${allEventsExport}": should import test_events_1 from the file "${allEventsExport}" with dependencies`, async () => {
    const CMD = `frodo iga event import -i 2dd3656c-c46d-4254-9959-91179227ed3e -f ${allEventsExport}`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event import --event-id 2dd3656c-c46d-4254-9959-91179227ed3e --file ${allEventsExport} --no-deps": should import test_events_1 from the file "${allEventsExport}"`, async () => {
    const CMD = `frodo iga event import --event-id 2dd3656c-c46d-4254-9959-91179227ed3e --file ${allEventsExport} --no-deps`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event import -f ${allEventsExport} --no-deps": should import first event from the file "${allEventsExport}"`, async () => {
    const CMD = `frodo iga event import -f ${allEventsExport} --no-deps`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event import -af ${allEventsExport}": should import all events from the file "${allEventsExport}" with dependencies`, async () => {
    const CMD = `frodo iga event import -af ${allEventsExport}`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event import --all --file ${allEventsExport} --no-deps": should import all events from the file "${allEventsExport}"`, async () => {
    const CMD = `frodo iga event import --all --file ${allEventsExport} --no-deps`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event import -AD ${allSeparateEventsDirectory}": should import all events from the directory "${allSeparateEventsDirectory}" with dependencies`, async () => {
    const CMD = `frodo iga event import -AD ${allSeparateEventsDirectory}`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event import --all-separate --directory ${allSeparateEventsDirectory} --no-deps": should import all events from the directory "${allSeparateEventsDirectory}"`, async () => {
    const CMD = `frodo iga event import --all-separate --directory ${allSeparateEventsDirectory} --no-deps`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });
});
