import fs from 'fs';
import {
  frodo,
  FrodoError,
  state,
  type CustomNodeExportInterface,
  type FullExportInterface,
  type FullExportOptions,
  type FullGlobalExportInterface,
  type FullImportOptions,
  type FullRealmExportInterface,
  type IdObjectSkeletonInterface,
  type MappingSkeleton,
  type ScriptExportInterface,
  type SyncSkeleton,
  type ThemeExportInterface,
  type WorkflowExportInterface,
} from '@rockcarver/frodo-lib';
import {
  getConfig,
  getFullExportConfig,
  getFullExportConfigFromDirectory,
} from '../utils/Config';
import {
  cleanupProgressIndicators,
  createProgressIndicator,
  printError,
  printMessage,
  updateProgressIndicator,
} from '../utils/Console';
import { OperationRun, printSkippedBuiltInRoles } from '../utils/OperationRun';
import { saveServersToFiles } from './classic/ServerOps';
import { extractWorkflowScriptsToFiles } from './cloud/iga/IgaWorkflowOps';
import {
  ManagedSkeleton,
  writeIdmObjectToDirectory,
  writeManagedJsonToDirectory,
} from './IdmOps';
import {
  writeMappingJsonToDirectory,
  writeSyncJsonToDirectory,
} from './MappingOps';
import { extractCustomNodeScriptsToFiles } from './NodeOps';
import { extractScriptsToFiles } from './ScriptOps';
import { extractThemeHTMLToFiles } from './ThemeOps';
import { isObject } from '../utils/General';
import { AmConfigEntityInterface } from '@rockcarver/frodo-lib/types/api/ApiTypes';

const { deleteScript } = frodo.script;
const { deleteTheme } = frodo.theme;
const { deleteOAuth2Client } = frodo.oauth2oidc.client;
const { deletePolicy } = frodo.authz.policy;
const { deletePolicySet } = frodo.authz.policySet;
const { deleteResourceType } = frodo.authz.resourceType;
const { deleteJourney } = frodo.authn.journey;
const { deleteApplication } = frodo.app;
const { deleteSocialIdentityProvider } = frodo.oauth2oidc.external;
const { deleteSaml2Provider } = frodo.saml2.entityProvider;
const { deleteCircleOfTrust } = frodo.saml2.circlesOfTrust;
const { deleteCIMDProfile } = frodo.oauth2oidc.cimd;
const { deleteOAuth2TrustedJwtIssuer } = frodo.oauth2oidc.issuer;
const { deleteAgent, deleteAgentGroup, deleteAIAgent } = frodo.agent;
const { deleteSecretStore } = frodo.secretStore;
const { deleteFullService } = frodo.service;
const { deleteInternalRole } = frodo.role;
const { deleteMapping } = frodo.idm.mapping;
const { deleteEmailTemplate } = frodo.email.template;
const { deleteConfigEntity } = frodo.idm.config;
const { deleteCustomNode } = frodo.authn.node;
const { deleteVariable } = frodo.cloud.variable;
const { deleteSecret } = frodo.cloud.secret;
const { deleteTelemetry } = frodo.cloud.telemetry;
const { deleteScope } = frodo.cloud.iga.scope;
const { deleteEvent } = frodo.cloud.iga.event;
const { deleteWorkflow } = frodo.cloud.iga.workflow;
const { deleteCertificationTemplate } = frodo.cloud.iga.certificationTemplate;
const { deleteRequestForm } = frodo.cloud.iga.requestForm;
const { deleteRequestType } = frodo.cloud.iga.requestType;
const { deleteGlossarySchema } = frodo.cloud.iga.glossary;
const { deleteRealm } = frodo.realm;
const { deleteAmConfigEntities } = frodo.am.config;

const {
  getTypedFilename,
  saveJsonToFile,
  getFilePath,
  getWorkingDirectory,
  getRealmsForExport,
  getRealmUsingExportFormat,
} = frodo.utils;
const { exportFullConfiguration, importFullConfiguration } = frodo.config;

/**
 * Export everything to a single file
 * The library reports every part of the configuration it could or could not export to the result
 * callback of an {@link OperationRun}: what can be exported is written to the file, and one
 * summary names what could not be.
 * @param {String} file file name
 * @param {boolean} includeMeta true to include metadata, false otherwise. Default: true
 * @param {boolean} keepModifiedProperties true to keep modified properties, otherwise delete them. Default: false
 * @param {FullExportOptions} options export options
 * @param {boolean} allowFailures true to report what could not be exported but still succeed. Default: false
 * @return {Promise<boolean>} a promise that resolves to true if successful, false otherwise
 */
export async function exportEverythingToFile(
  file: string,
  includeMeta: boolean = true,
  keepModifiedProperties: boolean = false,
  options: FullExportOptions = {
    useStringArrays: true,
    noDecode: false,
    coords: true,
    includeDefault: false,
    includeActiveValues: false,
    target: '',
    includeReadOnly: false,
    onlyCustom: false,
    onlyRealm: false,
    onlyGlobal: false,
    includeStatic: true,
    includeDynamic: true,
  },
  allowFailures: boolean = false
): Promise<boolean> {
  const run = new OperationRun({ unit: 'item', allowFailures });
  try {
    const exportData = await exportFullConfiguration(
      options,
      run.resultCallback()
    );
    let fileName = 'all.config.json';
    if (file) {
      fileName = file;
    }
    // the file is one more operation: when it cannot be written, that is named too
    await run.run(fileName, () =>
      saveJsonToFile(
        exportData,
        getFilePath(fileName, true),
        includeMeta,
        false,
        keepModifiedProperties
      )
    );
    return run.finish();
  } catch (error) {
    // not an item failure: the library could not even start the export
    printError(error);
    if (run.hasFailures) run.finish();
  }
  return false;
}

/**
 * Export everything to separate files
 * @param {boolean} extract Extracts the scripts from the exports into separate files if true
 * @param {boolean} includeMeta true to include metadata, false otherwise. Default: true
 * @param {boolean} keepModifiedProperties true to keep modified properties, otherwise delete them. Default: false
 * @param {FullExportOptions} options export options
 * @param {boolean} allowFailures true to report what could not be exported but still succeed. Default: false
 * @return {Promise<boolean>} a promise that resolves to true if successful, false otherwise
 */
export async function exportEverythingToFiles(
  extract: boolean = false,
  includeMeta: boolean = true,
  keepModifiedProperties: boolean = false,
  options: FullExportOptions = {
    useStringArrays: true,
    noDecode: false,
    coords: true,
    includeDefault: false,
    includeActiveValues: false,
    target: '',
    includeReadOnly: false,
    onlyCustom: false,
    onlyRealm: false,
    onlyGlobal: false,
    includeStatic: true,
    includeDynamic: true,
  },
  allowFailures: boolean = false
): Promise<boolean> {
  const run = new OperationRun({ unit: 'item', allowFailures });
  try {
    // what the library could not export is named in the summary; what it could is counted when it is written
    const reportFailure = run.resultCallback();
    const exportData: FullExportInterface = await exportFullConfiguration(
      options,
      (error, result) => {
        if (error) reportFailure(error, result);
      }
    );
    delete exportData.meta;
    const baseDirectory = getWorkingDirectory(true);

    // every kind of configuration is one operation: a failure is printed and named, the others are still written
    const exportKind = async (
      name: string,
      data: any,
      type: string,
      obj: any,
      directory: string
    ) => {
      if (!obj || !Object.keys(obj).length) return;
      await run.run(name, () =>
        exportItem(
          data,
          type,
          obj,
          directory,
          includeMeta,
          keepModifiedProperties,
          extract
        )
      );
    };
    for (const [type, obj] of Object.entries(exportData.global)) {
      await exportKind(
        `global/${type}`,
        exportData.global,
        type,
        obj,
        `${baseDirectory}/global`
      );
    }
    for (const [realm, data] of Object.entries(exportData.realm)) {
      for (const [type, obj] of Object.entries(data)) {
        await exportKind(
          `realm/${realm}/${type}`,
          data,
          type,
          obj,
          `${baseDirectory}/realm/${realm}`
        );
      }
    }
    return run.finish();
  } catch (error) {
    // not an item failure: the library could not even start the export
    printError(error);
    if (run.hasFailures) run.finish();
  }
  return false;
}

/**
 * Export item
 * @param {FullExportInterface} exportData the export data
 * @param {string} type the type of export data
 * @param {any} obj the export data for the given item
 * @param {string} baseDirectory the baseDirectory to export to
 * @param {boolean} includeMeta true to include metadata, false otherwise. Default: true
 * @param {boolean} keepModifiedProperties true to keep modified properties, otherwise delete them. Default: false
 * @param {boolean} extract Extracts the scripts from the exports into separate files if true
 */
export function exportItem(
  exportData,
  type,
  obj,
  baseDirectory,
  includeMeta,
  keepModifiedProperties,
  extract
) {
  if (!obj || !Object.keys(obj).length) {
    return;
  }
  let fileType = type;
  if (fileType === 'managedApplication') {
    fileType = 'application';
  } else if (fileType === 'application') {
    fileType = 'oauth2.app';
  } else if (fileType === 'trees') {
    fileType = 'journey';
  }
  if (!fs.existsSync(`${baseDirectory}/${fileType}`)) {
    fs.mkdirSync(`${baseDirectory}/${fileType}`, {
      recursive: true,
    });
  }
  if (type === 'saml') {
    const samlData = {
      saml: {
        cot: {},
        hosted: {},
        metadata: {},
        remote: {},
      },
    };
    if (obj.cot && Object.keys(obj.cot).length) {
      if (!fs.existsSync(`${baseDirectory}/cot`)) {
        fs.mkdirSync(`${baseDirectory}/cot`);
      }

      Object.entries(obj.cot).forEach(([id, value]: [string, any]) => {
        samlData.saml.cot = {
          [id]: value,
        };
        saveJsonToFile(
          samlData,
          `${baseDirectory}/cot/${getTypedFilename(id, 'cot.saml')}`,
          includeMeta,
          false,
          keepModifiedProperties
        );
      });
      samlData.saml.cot = {};
    }
    Object.entries(obj.hosted)
      .concat(Object.entries(obj.remote))

      .forEach(([id, value]: [string, any]) => {
        const filename = getTypedFilename(
          value.entityId ? value.entityId : id,
          fileType
        );
        const samlType = obj.hosted[id] ? 'hosted' : 'remote';
        samlData.saml[samlType][id] = value;
        samlData.saml.metadata = {
          [id]: obj.metadata[id],
        };
        saveJsonToFile(
          samlData,
          `${baseDirectory}/${fileType}/${filename}`,
          includeMeta,
          false,
          keepModifiedProperties
        );
        samlData.saml[samlType] = {};
      });
    if (!fs.readdirSync(`${baseDirectory}/${fileType}`).length) {
      fs.rmdirSync(`${baseDirectory}/${fileType}`);
    }
  } else if (type === 'authentication') {
    const fileName = getTypedFilename(
      `${baseDirectory.substring(baseDirectory.lastIndexOf('/') + 1)}`,
      'authentication.settings'
    );
    saveJsonToFile(
      {
        authentication: obj,
      },
      `${baseDirectory}/${fileType}/${fileName}`,
      includeMeta,
      false,
      keepModifiedProperties
    );
  } else if (type === 'sync') {
    writeSyncJsonToDirectory(
      obj as SyncSkeleton,
      `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}`,
      includeMeta,
      extract,
      undefined,
      keepModifiedProperties
    );
  } else if (type === 'server') {
    saveServersToFiles(
      obj,
      undefined,
      `${baseDirectory}/${fileType}`,
      extract,
      includeMeta
    );
  } else if (type === 'mapping') {
    for (const mapping of Object.values(obj)) {
      writeMappingJsonToDirectory(
        mapping as MappingSkeleton,
        `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}`,
        includeMeta,
        extract,
        keepModifiedProperties
      );
    }
  } else {
    Object.entries(obj).forEach(([id, value]: [string, any]) => {
      if (type === 'idm') {
        if (value != null) {
          if (extract && id === 'managed') {
            writeManagedJsonToDirectory(
              value as ManagedSkeleton,
              `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}/managed`,
              includeMeta,
              extract,
              undefined,
              keepModifiedProperties
            );
          } else {
            writeIdmObjectToDirectory(
              value as IdObjectSkeletonInterface,
              `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}`,
              includeMeta,
              extract,
              keepModifiedProperties
            );
          }
        }
      } else {
        let name =
          value && value.name && type !== 'emailTemplate'
            ? value.name
            : undefined;
        if (type === 'realm') {
          if (!name || name === '/') {
            name = 'root';
          } else {
            name = (value.parentPath.substring(1) + name).replaceAll('/', '-');
          }
        }
        if (type === 'nodeTypes') {
          name = value.displayName;
        }
        let filename = getTypedFilename(
          // Server information has an id of *, which is not an allowed file name character in windows
          name ? name : id === '*' ? 'information' : id,
          fileType
        );
        if (extract && type === 'script') {
          extractScriptsToFiles(
            exportData as ScriptExportInterface,
            id,
            `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}`
          );
        } else if (extract && type === 'nodeTypes') {
          extractCustomNodeScriptsToFiles(
            exportData as CustomNodeExportInterface,
            id,
            `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}`
          );
        } else if (extract && type === 'theme') {
          extractThemeHTMLToFiles(
            exportData as ThemeExportInterface,
            id,
            `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}/${name}`
          );
          filename = `${name}/${filename}`;
        } else if (extract && type === 'workflow') {
          extractWorkflowScriptsToFiles(
            exportData as WorkflowExportInterface,
            id,
            `${baseDirectory.substring(getWorkingDirectory(false).length + 1)}/${fileType}`
          );
        }
        if (!fs.existsSync(`${baseDirectory}/${fileType}`)) {
          fs.mkdirSync(`${baseDirectory}/${fileType}`);
        }
        saveJsonToFile(
          {
            [type]: {
              [id]: value,
            },
          },
          `${baseDirectory}/${fileType}/${filename}`,
          includeMeta,
          false,
          keepModifiedProperties
        );
      }
    });
  }
}

/**
 * Import everything from a single file
 * The library reports every part of the configuration it could or could not import to the result
 * callback of an {@link OperationRun}: what can be imported is imported, and one summary names
 * what could not be. The built-in internal roles that an old export holds are not imported and are
 * not failures: one note says that they were skipped. A file that cannot be read or parsed ends
 * the command whatever `--allow-failures` says.
 * @param {string} file The file path if importing everything from a single file
 * @param {FullImportOptions} options import options
 * @param {boolean} allowFailures true to report what could not be imported but still succeed. Default: false
 * @param {boolean} backup true to save a backup before importing. Default: true
 * @param {string} backupFile The backup file path. Default: BACKUP.config.json
 * @param {boolean} compareDelete true to delete configuration not present in the import. Default: false
 * @param {boolean} dryRun true to display planned deletions without making changes. Default: false
 * @return {Promise<boolean>} a promise that resolves to true if successful, false otherwise
 */
export async function importEverything(
  file?: string,
  options: FullImportOptions = {
    reUuidJourneys: false,
    reUuidCustomNodes: false,
    reUuidScripts: false,
    cleanServices: false,
    includeDefault: false,
    includeActiveValues: false,
    onlyCustom: false,
    includeStatic: true,
    includeDynamic: true,
    source: '',
  },
  allowFailures: boolean = false,
  backup: boolean = true,
  backupFile: string = 'BACKUP.config.json',
  compareDelete: boolean = false,
  dryRun: boolean = false
): Promise<boolean> {
  const run = new OperationRun({ unit: 'item', allowFailures });
  try {
    const data = file ? await getFullExportConfig(file) : await getFullExportConfigFromDirectory(getWorkingDirectory());
    let deploymentConfig: FullExportInterface;
    if (compareDelete || (!dryRun && backup)) {
      printMessage(backup ? 'Exporting backup configuration...' : 'Exporting configuration for comparison...')
      deploymentConfig = await exportFullConfiguration(
        {
          useStringArrays: true,
          noDecode: false,
          coords: true,
          includeDefault: options.includeDefault,
          includeActiveValues: options.includeActiveValues,
          includeReadOnly: false,
          onlyCustom: options.onlyCustom,
          onlyRealm: false,
          onlyGlobal: false,
          includeStatic: options.includeStatic,
          includeDynamic: options.includeDynamic,
        },
        run.resultCallback()
      );
      if (run.hasFailures && !allowFailures) {
        run.finish();
        return false;
      }
    }
    if (!dryRun && backup) {
      const saved = await run.run(backupFile, () =>
        saveJsonToFile(
          deploymentConfig,
          getFilePath(backupFile, true),
          true,
          false,
          true
        )
      );
      // If it fails to save, fail early regardless of allowFailures since backups are crucial
      if (!saved) {
        run.finish();
        return false;
      }
    }
    // TODO: In the future, we'll want to do dry run imports as well as deletes
    if (!dryRun) {
      const importedEntities = await importFullConfiguration(
        data,
        options,
        run.resultCallbackSkippingBuiltInRoles()
      );
      printSkippedBuiltInRoles(run.skippedBuiltInRoles);
      if (!importedEntities.length) {
        printMessage('No configuration was imported.', 'warn');
      }
      if (run.hasFailures && !allowFailures) {
        run.finish();
        return false;
      }
    }
    if (compareDelete) {
      const deletedEntities = await compareAndDelete(
        data,
        deploymentConfig,
        options,
        run,
        dryRun
      );
      if (!deletedEntities.length) {
        printMessage(
          dryRun
            ? 'No configuration to delete.'
            : 'No configuration was deleted.',
          'warn'
        );
      }
    }
    return run.finish();
  } catch (error) {
    // not an item failure: the file or directory could not be read or the import could not start
    cleanupProgressIndicators();
    printSkippedBuiltInRoles(run.skippedBuiltInRoles);
    printError(error);
    if (run.hasFailures) run.finish();
  }
  return false;
}

// TODO: Move compareAndDelete to the library (the reason being that we can get the delete all configuration function implemented as well)

/**
 * Compare local and deployment configuration and delete entities
 * that are not present in the local configuration.
 * @param {FullExportInterface} localConfig local configuration
 * @param {FullExportInterface} deploymentConfig deployment configuration
 * @param {FullImportOptions} options delete options
 * @param {OperationRun} run operation result tracking
 * @param {boolean} dryRun true to display planned deletions without deleting
 * @returns {Promise<IdObjectSkeletonInterface[]>} configurations that got deleted
 */
async function compareAndDelete(
  localConfig: FullExportInterface,
  deploymentConfig: FullExportInterface,
  options: FullImportOptions,
  run: OperationRun,
  dryRun: boolean = false
): Promise<IdObjectSkeletonInterface[]> {
  let indicatorId;
  const deletedEntities: IdObjectSkeletonInterface[] = [];

  // Compare and delete realm configurations.
  for (const [realm, deploymentRealmConfig] of Object.entries(
    deploymentConfig.realm
  )) {
    const localRealmConfig = localConfig.realm[realm];
    // Will delete the realm as part of the global configuration deletes if localRealm doesn't exist
    if (!localRealmConfig) continue;
    state.setRealm(getRealmUsingExportFormat(realm));
    indicatorId = createProgressIndicator(
      'determinate',
      1,
      `Comparing and deleting entities for ${realm} realm...`
    );``

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        localRealmConfig.authenticationChains as Record<string, AmConfigEntityInterface>,
        deploymentRealmConfig.authenticationChains as Record<string, AmConfigEntityInterface>,
        indicatorId,
        run,
        `${realm} realm authentication chain`,
        async (o) => deleteAmConfigEntities(o._id, 'authenticationChains', true),
        dryRun,
        options.includeStatic
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        localRealmConfig.webhookService as Record<string, AmConfigEntityInterface>,
        deploymentRealmConfig.webhookService as Record<string, AmConfigEntityInterface>,
        indicatorId,
        run,
        `${realm} realm webhook service`,
        async (o) => deleteAmConfigEntities(o._id, 'webhookService', true),
        dryRun,
        options.includeStatic
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        localRealmConfig.wsEntity as Record<string, AmConfigEntityInterface>,
        deploymentRealmConfig.wsEntity as Record<string, AmConfigEntityInterface>,
        indicatorId,
        run,
        `${realm} realm WS entity`,
        async (o) => deleteAmConfigEntities(o._id, 'wsEntity', true),
        dryRun,
        options.includeStatic
      ))
    );
    
    // TODO: Figure out if CIMD Profiles and AI Agents are necessary deletes to add here

    // TODO: Figure out delete service next descendants, we'll need to check for each of those
    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        localRealmConfig.service,
        deploymentRealmConfig.service,
        indicatorId,
        run,
        `${realm} realm service`,
        async (o) => deleteFullService(o._id, false),
        dryRun,
        options.includeStatic
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeStatic,
        localRealm.service,
        deploymentRealm.service,
        `${realm} realm service`,
        (id) => deleteFullService(id, false),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeStatic,
        localRealm.trees,
        deploymentRealm.trees,
        `${realm} realm journey`,
        // using deep true for now, could change in future.
        (id) =>
          deleteJourney(id, {
            deep: true,
            verbose: false,
            progress: false,
          }),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.policy,
        deploymentRealm.policy,
        `${realm} realm policy`,
        (_id, policy) => deletePolicy(policy._id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.policyset,
        deploymentRealm.policyset,
        `${realm} realm policy set`,
        (_id, policySet) => deletePolicySet(policySet.name),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.managedApplication,
        deploymentRealm.managedApplication,
        `${realm} realm managed application`,
        // using deep = false for now, could change in future
        (_id, application) => deleteApplication(application._id, false),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.trustedJwtIssuer,
        deploymentRealm.trustedJwtIssuer,
        `${realm} realm trusted JWT issuer`,
        (id) => deleteOAuth2TrustedJwtIssuer(id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.application,
        deploymentRealm.application,
        `${realm} realm OAuth2 client`,
        (_id, client) => deleteOAuth2Client(client._id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeStatic,
        localRealm.idp,
        deploymentRealm.idp,
        `${realm} realm social identity provider`,
        (id) => deleteSocialIdentityProvider(id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.saml?.hosted,
        deploymentRealm.saml?.hosted,
        `${realm} realm hosted SAML2 provider`,
        (id) => deleteSaml2Provider(id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.saml?.remote,
        deploymentRealm.saml?.remote,
        `${realm} realm remote SAML2 provider`,
        (id) => deleteSaml2Provider(id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.saml?.cot,
        deploymentRealm.saml?.cot,
        `${realm} realm circle of trust`,
        (_id, cot) => deleteCircleOfTrust(cot._id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.resourcetype,
        deploymentRealm.resourcetype,
        `${realm} realm resource type`,
        (_id, resourceType) => deleteResourceType(resourceType.uuid),
        run,
        dryRun,
        realm
      ))
    );
    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.agent,
        deploymentRealm.agent,
        `${realm} realm agent`,
        (_id, agent) => deleteAgent(agent._id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localRealm.agentGroup,
        deploymentRealm.agentGroup,
        `${realm} realm agent group`,
        (id) => deleteAgentGroup(id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeStatic,
        localRealm.secretstore,
        deploymentRealm.secretstore,
        `${realm} realm secret store`,
        (_id, secretStore) =>
          deleteSecretStore(secretStore._id, secretStore._type._id, false),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeStatic,
        localRealm.theme,
        deploymentRealm.theme,
        `${realm} realm theme`,
        (_id, theme) => deleteTheme(theme._id),
        run,
        dryRun,
        realm
      ))
    );

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeStatic,
        localRealm.script,
        deploymentRealm.script,
        `${realm} realm script`,
        (id) => deleteScript(id),
        run,
        dryRun,
        realm
      ))
    );
  }

  // Compare and delete global configuration.
  const localGlobal = localConfig.global;
  const deploymentGlobal = deploymentConfig.global;

  for (const category of ['otlp', 'splunk'] as const) {
    const localExporters = localGlobal.telemetry?.[category];
    const deploymentExporters = deploymentGlobal.telemetry?.[category];

    deletedEntities.push(
      ...(await compareAndDeleteEntity(
        options.includeDynamic,
        localExporters
          ? Object.fromEntries(
              localExporters.map((exporter) => [exporter.id, exporter])
            )
          : undefined,
        deploymentExporters
          ? Object.fromEntries(
              deploymentExporters.map((exporter) => [exporter.id, exporter])
            )
          : undefined,
        `Global ${category} telemetry exporter`,
        async (id) => {
          if (!id) {
            throw new FrodoError('Missing telemetry exporter ID.');
          }

          const deleted = await deleteTelemetry(id, category);

          if (!deleted.length) {
            throw new FrodoError(`Telemetry exporter '${id}' was not deleted.`);
          }
        },
        run,
        dryRun
      ))
    );
  }

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.scope,
      deploymentGlobal.scope,
      'Global IGA scope',
      (id) => deleteScope(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.event,
      deploymentGlobal.event,
      'Global IGA event',
      (id) => deleteEvent(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.workflow,
      deploymentGlobal.workflow,
      'Global IGA workflow',
      (id) => deleteWorkflow(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.certificationTemplate,
      deploymentGlobal.certificationTemplate,
      'Global IGA certification template',
      (id) => deleteCertificationTemplate(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.requestForm,
      deploymentGlobal.requestForm,
      'Global IGA request form',
      (id) => deleteRequestForm(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.requestType,
      deploymentGlobal.requestType,
      'Global IGA request type',
      (id) => deleteRequestType(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.internalRole,
      deploymentGlobal.internalRole,
      'Global internal role',
      (_id, role) => deleteInternalRole(role._id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.service,
      deploymentGlobal.service,
      'Global service',
      (id) => deleteFullService(id, true),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.mapping,
      deploymentGlobal.mapping,
      'Global IDM mapping',
      (_id, mapping) => deleteMapping(mapping._id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.sync?.mappings
        ? Object.fromEntries(
            localGlobal.sync.mappings
              .filter((mapping) => mapping?.name)
              .map((mapping) => [`sync/${mapping.name}`, mapping])
          )
        : undefined,
      deploymentGlobal.sync?.mappings
        ? Object.fromEntries(
            deploymentGlobal.sync.mappings
              .filter((mapping) => mapping?.name)
              .map((mapping) => [`sync/${mapping.name}`, mapping])
          )
        : undefined,
      'Global IDM synchronization mapping',
      (id) => deleteMapping(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.emailTemplate,
      deploymentGlobal.emailTemplate,
      'Global email template',
      (id) => deleteEmailTemplate(id.replace(/^emailTemplate\//, '')),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.glossarySchema,
      deploymentGlobal.glossarySchema,
      'Global IGA glossary schema',
      (id) => deleteGlossarySchema(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.idm,
      deploymentGlobal.idm,
      'Global IDM configuration entity',
      (_id, entity) => deleteConfigEntity(entity._id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.variable,
      deploymentGlobal.variable,
      'Global ESV variable',
      (id) => deleteVariable(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeDynamic,
      localGlobal.secret,
      deploymentGlobal.secret,
      'Global ESV secret',
      (id) => deleteSecret(id),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.secretstore,
      deploymentGlobal.secretstore,
      'Global secret store',
      (_id, secretStore) =>
        deleteSecretStore(secretStore._id, secretStore._type._id, true),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.nodeTypes,
      deploymentGlobal.nodeTypes,
      'Global custom node',
      (_id, node) => deleteCustomNode(node._id.replace(/-1$/, '')),
      run,
      dryRun
    ))
  );

  deletedEntities.push(
    ...(await compareAndDeleteEntity(
      options.includeStatic,
      localGlobal.realm,
      deploymentGlobal.realm,
      'Global realm',
      (_id, realm) => deleteRealm(realm._id),
      run,
      dryRun
    ))
  );

  printMessage(
    `Total configuration entities ${dryRun ? 'to be deleted' : 'deleted'}: ${deletedEntities.length}`
  );

  return deletedEntities;
}

/**
 * Compare and delete configuration entities that are not present locally.
 * @param {Record<string, T> | null | undefined} localEntities The local entities export
 * @param {Record<string, T> | null | undefined} deploymentEntities The deployed entities export
 * @param {string} indicatorId The progress indicator id
 * @param {OperationRun} run The operation runner
 * @param {string} type The type of the entity (for logging purposes)
 * @param {(entity: T) => Promise<T>} deleteEntity The function that deletes the entity
 * @param {boolean} dryRun True to dry run the delete (will print and return entities that would've been deleted), false to run real deletes. Default: false
 * @param {boolean} perform Performs and returns the export if true, otherwise returns empty array. Default: false
 * @returns {T[]} Returns the delete entities, or an empty array if nothing is deleted
 */
async function compareAndDeleteEntity<T extends IdObjectSkeletonInterface>(
  localEntities: Record<string, T> | null | undefined,
  deploymentEntities: Record<string, T> | null | undefined,
  indicatorId: string,
  run: OperationRun,
  type: string,
  deleteEntity: (entity: T) => Promise<T | T[]>,
  dryRun: boolean = false,
  perform: boolean = false
): Promise<T[]> {
  const deletedEntities: T[] = [];

  // Skip disabled or missing configuration sections.
  if (!perform || !isObject(deploymentEntities)) {
    return deletedEntities;
  }

  // Identify deployment entities that do not exist locally.
  for (let [id, entity] of Object.entries(deploymentEntities)) {
    if (!isObject(entity) || (isObject(localEntities) && isObject(localEntities[id]))) continue;

    // Display and record planned deletions.
    try {
      let successMessage = `Deleted ${type}: ${id}`;
      let deletedEntity: T | T[] = entity;
      if (dryRun) {
        successMessage = `Dry run: ${successMessage}`;
      } else {
        deletedEntity = await deleteEntity(deletedEntity);
      }
      if (Array.isArray(deletedEntity)) deletedEntities.push(...deletedEntity);
      else deletedEntities.push(deletedEntity);
      printMessage(successMessage);
      run.recordSuccess();
      updateProgressIndicator(indicatorId, successMessage);
    } catch (e) {
      const errorMessage = `Error deleting ${type}: ${id}`;
      printError(e, errorMessage);
      run.recordFailure(errorMessage, e);
      updateProgressIndicator(indicatorId, errorMessage);
    }
  }

  return deletedEntities;
}

/**
 * Import one config entity from a file. That is one operation: a failure is printed, and the
 * function answers with the outcome (the caller sets the exit code).
 * @param {string} file The file path
 * @param {boolean} global true to import into the global config, false into the current realm. Default: false
 * @param {FullImportOptions} options import options
 * @return {Promise<boolean>} a promise that resolves to true if successful, false otherwise
 */
export async function importEntityfromFile(
  file: string,
  global = false,
  options: FullImportOptions = {
    reUuidJourneys: false,
    reUuidCustomNodes: false,
    reUuidScripts: false,
    cleanServices: false,
    includeDefault: false,
    includeActiveValues: false,
    includeDynamic: true,
    includeStatic: true,
    onlyCustom: false,
    source: '',
  }
): Promise<boolean> {
  try {
    const data = {
      global: {},
      realm: {},
    } as FullExportInterface;
    if (global) {
      await getConfig(
        data.global as FullGlobalExportInterface,
        file,
        undefined
      );
    } else {
      const currentRealm =
        (state.getRealm().startsWith('/') ? '' : '/') + state.getRealm();
      const realm = (await getRealmsForExport()).find(
        (r) => getRealmUsingExportFormat(r) === currentRealm
      );
      if (!realm) {
        throw new FrodoError(
          `Unable to find the realm '${currentRealm}' in deployment. Unable to proceed with import`
        );
      }
      data.realm[realm] = {} as FullRealmExportInterface;
      await getConfig(data.realm[realm], file, undefined);
    }
    let failed = false;
    const imports = await importFullConfiguration(data, options, (error) => {
      if (!error) return;
      printError(error);
      failed = true;
    });
    if (imports.length === 0) {
      throw new FrodoError(`No imports were made`);
    }
    return !failed;
  } catch (error) {
    printError(error);
  }
  return false;
}
