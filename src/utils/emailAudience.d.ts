export type EmailRecipient = {email:string;name:string;company:string;category:string;vars:Record<string,string>;sources:string[];segments:string[];status:string;checkedIn:boolean}
export type RecipientReview={records:EmailRecipient[];invalid:number;duplicates:number;previous:number;missing:number}
type Template={category:string;subject:string;body_html:string}
export const SEGMENTS: {id:string;label:string}[]
export const LEGACY_VARS:Record<string,string>
export function normalizeEmail(value:unknown):string
export function emailIsValid(value:string):boolean
export function requiredVariables(template:Template):string[]
export function defaultSegments(category:string):string[]
export function buildAudience(data:Record<string,any[]>):EmailRecipient[]
export function reviewAudience(rows:EmailRecipient[],logs:any[],segments:string[],status:string,template:Template):RecipientReview
export function audienceCounts(rows:EmailRecipient[],logs:any[],status:string,template:Template):Record<string,number>
