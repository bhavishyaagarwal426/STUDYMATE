import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
export function isPublicAddress(address: string): boolean {
    try {
        return ipaddr.process(address).range() === 'unicast';
    }
    catch {
        return false;
    }
}
export function publicUrl(input: string): URL {
    let url: URL;
    try {
        url = new URL(input);
    }
    catch {
        throw new Error('publicHttpsOnly');
    }
    if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443'))
        throw new Error('publicHttpsOnly');
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.onion'))
        throw new Error('blockedUrl');
    url.hash = '';
    return url;
}
export async function resolvePublic(url: URL) {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = await lookup(host, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(item => !isPublicAddress(item.address)))
        throw new Error('blockedUrl');
    return addresses[0];
}
