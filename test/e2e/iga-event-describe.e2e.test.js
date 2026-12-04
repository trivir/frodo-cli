/** See test/e2e/README.md for how to write and record e2e tests. */

/*
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event describe -i testEvent1 -f test/e2e/exports/all/allEvents.event.json
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event describe --event-id testEvent1
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event describe --file test/e2e/exports/all/allEvents.event.json
 */
import cp from 'child_process';
import { promisify } from 'util';
import { getEnv, removeAnsiEscapeCodes } from './utils/TestUtils';
import { iga_connection as ic } from './utils/TestConfig';

const exec = promisify(cp.exec);

process.env['FRODO_MOCK'] = '1';
const igaEnv = getEnv(ic);

const allEventsFile = "test/e2e/exports/all/allEvents.event.json";

describe(`frodo iga event describe`, () => {
  test(`"frodo iga event describe -i 3e0cddc2-6797-42a1-b95e-aa5201837467 -f ${allEventsFile}": should describe event 'test_events_1' from file ${allEventsFile}`, async () => {
    const CMD = `frodo iga event describe -i 3e0cddc2-6797-42a1-b95e-aa5201837467 -f ${allEventsFile}`;
    const { stdout } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
  });

  test(`"frodo iga event describe --event-id 3e0cddc2-6797-42a1-b95e-aa5201837467": should describe event 'test_events_1'`, async () => {
    const CMD = `frodo iga event describe --event-id 3e0cddc2-6797-42a1-b95e-aa5201837467`;
    const { stdout } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
  });

  test(`"frodo iga event describe --file ${allEventsFile}": should describe first events from file ${allEventsFile}`, async () => {
    const CMD = `frodo iga event describe --file ${allEventsFile}`;
    const { stdout } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
  });
});
