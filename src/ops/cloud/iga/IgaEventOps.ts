import fs from 'fs';
import {
  frodo,
  FrodoError,
  type CertificationTemplateSkeleton,
  type EventExportInterface,
  type EventExportOptions,
  type EventImportOptions,
  type EventSkeleton,
} from '@rockcarver/frodo-lib';
import c from '../../../utils/ColorTheme';
import {
  buildConditionFilterTreeOutput,
  createKeyValueTable,
  createProgressIndicator,
  createTable,
  getTableRowsFromArray,
  printError,
  printMessage,
  stopProgressIndicator,
  updateProgressIndicator,
} from '../../../utils/Console';
import { OperationRun } from '../../../utils/OperationRun';
import * as EmailTemplate from '../../EmailTemplateOps';
import { errorHandler } from '../../utils/OpsUtils';

const {
  getTypedFilename,
  saveToFile,
  saveJsonToFile,
  getFilePath,
  getWorkingDirectory,
  readJsonFile,
} = frodo.utils;
const {
  importEvents,
  readEvents,
  exportEvent,
  exportEventByName,
  exportEvents,
  deleteEvent: _deleteEvent,
  deleteEventByName,
  deleteEvents: _deleteEvents,
} = frodo.cloud.iga.event;

/**
 * Get a one-line description of the event
 * @param {EventSkeleton} eventObj event object to describe
 * @returns {string} a one-line description
 */
export function getOneLineDescription(eventObj: EventSkeleton): string {
  return `[${eventObj.id}] ${eventObj.name}`;
}

/**
 * List all the events
 * @param {boolean} long Long version, all the fields
 * @returns {Promise<boolean>} a promise resolving to true if successful, false otherwise
 */
export async function listEvents(long: boolean = false): Promise<boolean> {
  try {
    const events = await readEvents();
    if (!long) {
      for (const event of events) {
        printMessage(`${event.name || event.id}`, 'data');
      }
      return true;
    }
    const table = createTable([
      'ID',
      'Name',
      'Status',
      'Trigger',
      'Action',
      'Description',
    ]);
    for (const event of events) {
      table.push([
        event.id,
        event.name,
        event.status === 'active'
          ? c.positive(event.status)
          : c.negative(event.status),
        `${event.entityType} ${event.mutationType}`,
        event.action.type === 'orchestration'
          ? `${c.blue('Workflow')} - ${event.action.name}`
          : `${c.yellow('Certification')} - ${(event.action.template as CertificationTemplateSkeleton).name || event.action.template.id}`,
        event.description,
      ]);
    }
    printMessage(table.toString(), 'data');
    return true;
  } catch (error) {
    printError(error);
  }
  return false;
}

/**
 * Describe event. If both eventId or eventName provided, prioritizes eventId.
 * @param {string} eventId The event ID
 * @param {string} eventName The event name
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function describeEvent(
  eventId?: string,
  eventName?: string
): Promise<boolean> {
  try {
    const eventExport = eventId
      ? await exportEvent(eventId)
      : await exportEventByName(eventName);
    const event = Object.values(eventExport.event)[0];
    const propTable = createKeyValueTable();
    propTable.push([c.heading('Id'), event.id]);
    propTable.push([c.heading('Name'), event.name]);
    propTable.push([c.heading('Description'), event.description]);
    propTable.push([
      c.heading('Status'),
      event.status === 'active'
        ? c.positive(event.status)
        : c.negative(event.status),
    ]);
    propTable.push([
      c.heading('Trigger'),
      `${event.entityType} ${event.mutationType}`,
    ]);
    propTable.push([
      c.heading('Action'),
      event.action.type === 'orchestration'
        ? `${c.blue('Workflow')} - ${event.action.name}`
        : `${c.yellow('Certification')} - ${(event.action.template as CertificationTemplateSkeleton).name || event.action.template.id}`,
    ]);
    if (event.action.type === 'orchestration') {
      const variableMappings = Object.entries(
        event.action.parameters || {}
      ).map(([variable, value]) => `${variable}=${value}`);
      getTableRowsFromArray(
        propTable,
        `Worflow Variables (${variableMappings.length})`,
        variableMappings
      );
    }
    getTableRowsFromArray(
      propTable,
      `Owners (${event.owners.length})`,
      event.owners.map((o) => `${o.givenName} ${o.sn} (${o.userName})`)
    );
    getTableRowsFromArray(
      propTable,
      'Triggers For',
      Object.keys(event.condition).length
        ? buildConditionFilterTreeOutput(event.condition)
        : ['all']
    );
    printMessage(propTable.toString(), 'data');
    // Email Templates
    if (Object.entries(eventExport.emailTemplate).length) {
      printMessage(
        `\nEmail Templates (${
          Object.entries(eventExport.emailTemplate).length
        }):`,
        'data'
      );
      for (const templateData of Object.values(eventExport.emailTemplate)) {
        printMessage(
          `- ${EmailTemplate.getOneLineDescription(templateData)}`,
          'data'
        );
      }
    }
    return true;
  } catch (error) {
    printError(error);
  }
  return false;
}

/**
 * Export event to file
 * @param {string} eventId The event ID
 * @param {string} eventName The event name
 * @param {string} file file name
 * @param {boolean} includeMeta true to include metadata, false otherwise. Default: true
 * @param {boolean} keepModifiedProperties true to keep modified properties, otherwise delete them. Default: false
 * @param {EventExportOptions} options export options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function exportEventToFile(
  eventId?: string,
  eventName?: string,
  file?: string,
  includeMeta: boolean = true,
  keepModifiedProperties: boolean = false,
  options: EventExportOptions = { deps: true }
): Promise<boolean> {
  const identifier = eventId || eventName;
  const indicatorId = createProgressIndicator(
    'determinate',
    1,
    `Exporting ${identifier}...`
  );
  try {
    const exportData = eventId
      ? await exportEvent(eventId, options)
      : await exportEventByName(eventName, options);
    if (!file) {
      file = getTypedFilename(identifier, 'event');
    }
    const filePath = getFilePath(file, true);
    updateProgressIndicator(
      indicatorId,
      `Saving ${identifier} to ${filePath}...`
    );
    saveJsonToFile(
      exportData,
      filePath,
      includeMeta,
      false,
      keepModifiedProperties
    );
    stopProgressIndicator(
      indicatorId,
      `Exported event ${identifier} to file`,
      'success'
    );
    return true;
  } catch (error) {
    stopProgressIndicator(
      indicatorId,
      `Error exporting event ${identifier} to file`,
      'fail'
    );
    printError(error);
  }
  return false;
}

/**
 * Export all events to file
 * @param {string} file file name
 * @param {boolean} includeMeta true to include metadata, false otherwise. Default: true
 * @param {boolean} keepModifiedProperties true to keep modified properties, otherwise delete them. Default: false
 * @param {EventExportOptions} options export options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function exportEventsToFile(
  file: string,
  includeMeta: boolean = true,
  keepModifiedProperties: boolean = false,
  options: EventExportOptions = { deps: true }
): Promise<boolean> {
  try {
    const exportData = await exportEvents(options);
    if (!file) {
      file = getTypedFilename(`allEvents`, 'event');
    }
    saveJsonToFile(
      exportData,
      getFilePath(file, true),
      includeMeta,
      false,
      keepModifiedProperties
    );
    return true;
  } catch (error) {
    printError(error, `Error exporting events to file`);
  }
  return false;
}

/**
 * Export all event to separate files
 * @param {boolean} includeMeta true to include metadata, false otherwise. Default: true
 * @param {boolean} allowFailures true to report events that could not be exported but still succeed. Default: false
 * @param {boolean} keepModifiedProperties true to keep modified properties, otherwise delete them. Default: false
 * @param {EventExportOptions} options export options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function exportEventsToFiles(
  includeMeta: boolean = true,
  allowFailures: boolean = false,
  keepModifiedProperties: boolean = false,
  options: EventExportOptions = { deps: true }
): Promise<boolean> {
  let indicatorId;
  const run = new OperationRun({ unit: 'event', allowFailures });
  try {
    const events = await readEvents();
    indicatorId = createProgressIndicator(
      'determinate',
      events.length,
      `Exporting events...`
    );
    const eventNames = {};
    for (const event of events) {
      const count = eventNames[event.name] ?? 0;
      const filePath = getFilePath(
        getTypedFilename(
          count ? `${event.name} (${count})` : event.name,
          'event'
        ),
        true
      );
      eventNames[event.name] = count + 1;
      saveToFile(
        'event',
        await exportEvent(event.id, options),
        'id',
        filePath,
        includeMeta,
        keepModifiedProperties
      );
      updateProgressIndicator(
        indicatorId,
        `Exporting ${event.name} to ${filePath}...`
      );
      run.recordSuccess();
    }
    stopProgressIndicator(
      indicatorId,
      `Successfully exported ${events.length} events to files`,
      'success'
    );
    return run.finish();
  } catch (error) {
    stopProgressIndicator(
      indicatorId,
      `Error exporting events to files`,
      'success'
    );
    printError(error, `Error exporting events to files`);
    if (run.hasFailures) run.finish();
  }
  return false;
}

/**
 * Import a event from file
 * @param {string} file import file name
 * @param {string} eventId The event ID
 * @param {string} eventName The event name
 * @param {EventImportOptions} options import options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function importEventFromFile(
  file: string,
  eventId?: string,
  eventName?: string,
  options: EventImportOptions = { deps: true }
): Promise<boolean> {
  const identifier = eventId || eventName;
  const indicatorId = createProgressIndicator(
    'determinate',
    1,
    `Importing event ${identifier}...`
  );
  try {
    const importData = readJsonFile(
      getFilePath(file),
      false
    ) as EventExportInterface;
    const imported = await importEvents(
      importData,
      eventId,
      eventName,
      options,
      errorHandler
    );
    if (imported.length === 0) {
      throw new FrodoError(`Event ${identifier} not found.`);
    }
    stopProgressIndicator(
      indicatorId,
      `Successfully imported event ${identifier}.`,
      'success'
    );
    return true;
  } catch (error) {
    stopProgressIndicator(
      indicatorId,
      `Error importing event ${identifier}`,
      'fail'
    );
    printError(error);
  }
  return false;
}

/**
 * Import events from file
 * @param {String} file file name
 * @param {boolean} allowFailures true to report workflows that could not be imported but still succeed. Default: false
 * @param {EventImportOptions} options import options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function importEventsFromFile(
  file: string,
  allowFailures: boolean = false,
  options: EventImportOptions = { deps: true }
): Promise<boolean> {
  const run = new OperationRun({ unit: 'event', allowFailures });
  let indicatorId: string;
  try {
    const importData = readJsonFile(
      getFilePath(file),
      false
    ) as EventExportInterface;
    indicatorId = createProgressIndicator(
      'determinate',
      Object.keys(importData.event).length,
      `Importing events...`
    );
    await importEvents(
      importData,
      undefined,
      undefined,
      options,
      (error, event) => {
        updateProgressIndicator(
          indicatorId,
          error ? 'Error importing event' : `Imported event ${event.name}`
        );
        run.resultCallback()(error, event);
      }
    );
    stopProgressIndicator(
      indicatorId,
      run.hasFailures
        ? `Error(s) importing events from file ${file}.`
        : `Successfully imported events from file ${file}.`,
      run.hasFailures ? 'fail' : 'success'
    );
    return run.finish();
  } catch (error) {
    stopProgressIndicator(indicatorId, `Error importing events.`, 'fail');
    printError(error, `Error importing events from file ${file}`);
    if (run.hasFailures) run.finish();
  }
  return false;
}

/**
 * Import all events from separate files
 * @param {boolean} allowFailures true to report workflows that could not be imported but still succeed. Default: false
 * @param {EventImportOptions} options import options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function importEventsFromFiles(
  allowFailures: boolean = false,
  options: EventImportOptions = { deps: true }
): Promise<boolean> {
  const run = new OperationRun({ unit: 'event', allowFailures });
  let indicatorId: string;
  try {
    const names = fs.readdirSync(getWorkingDirectory());
    const eventFiles = names.filter((name) =>
      name.toLowerCase().endsWith('.event.json')
    );
    indicatorId = createProgressIndicator(
      'determinate',
      eventFiles.length,
      'Importing events...'
    );
    for (const file of eventFiles) {
      try {
        const importData = readJsonFile(
          getFilePath(file),
          false
        ) as EventExportInterface;
        await importEvents(
          importData,
          undefined,
          undefined,
          options,
          run.resultCallback()
        );
        updateProgressIndicator(
          indicatorId,
          `Imported events from file ${file}...`
        );
      } catch (error) {
        updateProgressIndicator(
          indicatorId,
          `Error importing events from file ${file}...`
        );
        printError(error, `Error importing events from ${file}`);
        run.recordFailure(file, error);
      }
    }
    stopProgressIndicator(
      indicatorId,
      run.hasFailures
        ? `Error(s) importing events.`
        : `Successfully imported events.`,
      run.hasFailures ? 'fail' : 'success'
    );
    return run.finish();
  } catch (error) {
    // not an item failure: the directory could not be read
    stopProgressIndicator(indicatorId, `Error importing events.`, 'fail');
    printError(error, `Error importing events from files`);
    if (run.hasFailures) run.finish();
  }
  return false;
}

/**
 * Import first event from file
 * @param {string} file import file name
 * @param {EventImportOptions} options import options
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function importFirstEventFromFile(
  file: string,
  options: EventImportOptions = { deps: true }
): Promise<boolean> {
  const indicatorId = createProgressIndicator(
    'determinate',
    1,
    `Importing first event from file ${file}...`
  );
  try {
    const importData = readJsonFile(
      getFilePath(file),
      false
    ) as EventExportInterface;
    const ids = Object.keys(importData.event);
    if (ids.length === 0)
      throw new FrodoError(`No events found in import data`);
    await importEvents(importData, ids[0], undefined, options, errorHandler);
    stopProgressIndicator(
      indicatorId,
      `Successfully imported first event ${importData.event[ids[0]].name} from file ${file}.`,
      'success'
    );
    return true;
  } catch (error) {
    stopProgressIndicator(
      indicatorId,
      `Error importing first event from file ${file}`,
      'fail'
    );
    printError(error);
  }
  return false;
}

/**
 * Delete event. If both eventId or eventName provided, prioritizes eventId.
 * @param {string} eventId The event ID
 * @param {string} eventName The event name
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function deleteEvent(
  eventId?: string,
  eventName?: string
): Promise<boolean> {
  const identifier = eventId || eventName;
  const spinnerId = createProgressIndicator(
    'indeterminate',
    undefined,
    `Deleting event ${identifier}...`
  );
  try {
    if (eventId) {
      await _deleteEvent(eventId);
    } else {
      await deleteEventByName(eventName);
    }
    stopProgressIndicator(
      spinnerId,
      `Deleted event ${identifier}...`,
      'success'
    );
    return true;
  } catch (error) {
    stopProgressIndicator(spinnerId, `Error: ${error.message}`, 'fail');
    printError(error);
  }
  return false;
}

/**
 * Delete events.
 * @param {boolean} allowFailures true to report events that could not be deleted but still succeed. Default: false
 * @returns {Promise<boolean>} true if successful, false otherwise
 */
export async function deleteEvents(allowFailures?: boolean): Promise<boolean> {
  const spinnerId = createProgressIndicator(
    'indeterminate',
    undefined,
    `Deleting events...`
  );
  const run = new OperationRun({ unit: 'event', allowFailures });
  try {
    await _deleteEvents(run.resultCallback());
    stopProgressIndicator(
      spinnerId,
      run.hasFailures
        ? `Some events could not be deleted.`
        : `Deleted events...`,
      run.hasFailures ? 'fail' : 'success'
    );
    return run.finish();
  } catch (error) {
    stopProgressIndicator(spinnerId, `Error: ${error.message}`, 'fail');
    printError(error);
    if (run.hasFailures) run.finish();
  }
  return false;
}
