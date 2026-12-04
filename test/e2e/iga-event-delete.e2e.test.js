/** See test/e2e/README.md for how to write and record e2e tests. */

/*
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event delete -i 2dd3656c-c46d-4254-9959-91179227ed3e
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event delete -i 2dd3656c-c46d-4254-9959-91179227ed3e
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event delete --event-id testEvent4
FRODO_MOCK=record FRODO_NO_CACHE=1 FRODO_HOST=https://openam-frodo-dev.forgeblocks.com/am frodo iga event delete -d --all
 */

import cp from 'child_process';
import { promisify } from 'util';
import { getEnv, removeAnsiEscapeCodes } from './utils/TestUtils';
import { iga_connection as ic } from './utils/TestConfig';

const exec = promisify(cp.exec);

process.env['FRODO_MOCK'] = '1';
const igaEnv = getEnv(ic);

describe(`frodo iga event delete`, () => {
  test(`"frodo iga event delete -i 2dd3656c-c46d-4254-9959-91179227ed3e": should delete test_events_1`, async () => {
    const CMD = `frodo iga event delete -i 2dd3656c-c46d-4254-9959-91179227ed3e`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });

  test(`"frodo iga event delete --event-id 0cd9b6d7-2826-4764-92fc-be6a0b2f61b8": Should delete testEvent4`, async () => {
    const CMD = `frodo iga event delete --event-id 0cd9b6d7-2826-4764-92fc-be6a0b2f61b8`;
    const { stdout, stderr } = await exec(CMD, igaEnv);
    expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
    expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });
/**
 * Delete all only require a try catch because the events
 * custom-1-BasicEntitlementGrant has a conflicting instance that makes it impossible to delete.
 * As far as we know this conflicting instance cannot be removed and will require ping support to resolve
 */
  test(`"frodo iga event delete --all": should delete all events`, async () => {
    const CMD = `frodo iga event delete --all`;
    let stdout = '';
    let stderr = '';
    try{
      ({ stdout, stderr } = await exec(CMD, igaEnv));
      }
      catch (e){
        stdout = e.stdout ?? ''
        stderr = e.stderr ?? e.message
      }
      expect(removeAnsiEscapeCodes(stdout)).toMatchSnapshot();
      expect(removeAnsiEscapeCodes(stderr)).toMatchSnapshot();
  });}
  
);
