import { frodo, state } from '@rockcarver/frodo-lib';
import { Option } from 'commander';
import * as s from '../../../help/SampleData';
import { getTokens } from '../../../ops/AuthenticateOps';
import { deleteEvent, deleteEvents } from '../../../ops/cloud/iga/IgaEventOps';
import {
  checkBulkDelete,
  confirmBulkDelete,
} from '../../../utils/BulkDeleteGuard';
import c from '../../../utils/ColorTheme';
import { printMessage, verboseMessage } from '../../../utils/Console.js';
import { FrodoCommand } from '../../FrodoCommand';

const { CLOUD_DEPLOYMENT_TYPE_KEY } = frodo.utils.constants;

const deploymentTypes = [CLOUD_DEPLOYMENT_TYPE_KEY];

export default function setup() {
  const program = new FrodoCommand(
    'frodo iga event delete',
    [],
    deploymentTypes
  );

  program
    .description('Delete events.')
    .addOption(
      new Option(
        '-i, --event-id <event-id>',
        'Event id. Cannot be used with -n or -a.'
      ).conflicts(['eventName', 'all'])
    )
    .addOption(
      new Option(
        '-n, --event-name <event-name>',
        'Event name. Cannot be used with -i or -a.'
      ).conflicts(['eventId', 'all'])
    )
    .addOption(
      new Option(
        '-y, --yes',
        'Do not ask for confirmation before deleting all events. Required with -a when there is no terminal.'
      )
    )
    .addOption(
      new Option('-a, --all', 'Delete all events. Ignored with -i or -n.')
    )
    .addHelpText(
      'after',
      `Usage Examples:\n` +
        `  Delete event by id:\n` +
        c.command(`  $ frodo iga event delete -i ${s.genericUuid}\n`) +
        `  Delete event by name:\n` +
        c.command(`  $ frodo iga event delete -n ${s.genericName}\n`) +
        `  Delete all events:\n` +
        c.command(`  $ frodo iga event delete -a\n`)
    )
    .requireOneOf({
      options: ['eventId', 'eventName', 'all'],
      purpose: 'which events',
    })
    .multiOp()
    .action(
      // implement command logic inside action handler
      async (host, realm, user, password, options, command) => {
        command.handleDefaultArgsAndOpts(
          host,
          realm,
          user,
          password,
          options,
          command
        );
        if (
          options.all &&
          !checkBulkDelete({
            what: 'all events',
            yes: options.yes,
            dryRunAvailable: false,
          })
        ) {
          process.exitCode = 1;
          return;
        }
        const getTokensIsSuccessful = await getTokens(
          false,
          true,
          deploymentTypes
        );
        if (!getTokensIsSuccessful) {
          process.exitCode = 1;
          return;
        }
        if (!state.getIsIGA()) {
          printMessage(
            'Command not supported for non-IGA cloud tenants',
            'error'
          );
          process.exitCode = 1;
          return;
        }
        let outcome = false;
        if (options.eventId || options.eventName) {
          verboseMessage(
            `Deleting event ${options.eventId || options.eventName}`
          );
          outcome = await deleteEvent(options.eventId, options.eventName);
        } else if (
          options.all &&
          (await confirmBulkDelete({
            what: 'all events',
            yes: options.yes,
            dryRunAvailable: false,
          }))
        ) {
          verboseMessage(`Deleting event all events...`);
          outcome = await deleteEvents(options.allowFailures);
        }
        if (!outcome) process.exitCode = 1;
      }
      // end command logic inside action handler
    );

  return program;
}
