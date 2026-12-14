import {createHash} from 'node:crypto';
import {promptBundle} from './prompt-bundle';
export const promptVersion='1.0.0';
export type PromptName=keyof typeof promptBundle;
export function prompt(name:PromptName,contract=''){
  return promptBundle[name]+'\n\n## Required output contract\n\n'+contract;
}
export function promptHash(name:PromptName){return createHash('sha256').update(promptBundle[name]).digest('hex');}
