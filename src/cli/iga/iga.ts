import { frodo } from '@rockcarver/frodo-lib';
import { FrodoStubCommand } from '../FrodoCommand';
import GlossaryCmd from './glossary/iga-glossary';
import WorkflowCmd from './workflow/iga-workflow';

export default function setup() {
  const { CLOUD_DEPLOYMENT_TYPE_KEY } = frodo.utils.constants;

  const program = new FrodoStubCommand('iga', [
    CLOUD_DEPLOYMENT_TYPE_KEY,
  ]).description('Manage IGA configuration.');

  program.addCommand(WorkflowCmd().name('workflow').showHelpAfterError());

  program.addCommand(GlossaryCmd().name('glossary').showHelpAfterError());

  program.showHelpAfterError();
  return program;
}
