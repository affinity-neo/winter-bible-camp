import {readFileSync} from 'node:fs';
export function load(){return Object.fromEntries(['camp','staff','schedule','absences','meals','supplies','notices','provisions'].map(n=>[n,JSON.parse(readFileSync(new URL(`../data/${n}.json`,import.meta.url),'utf8'))]));}
