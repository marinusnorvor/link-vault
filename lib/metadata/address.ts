// Which IP addresses the metadata fetcher may connect to. Anything that is not a normal,
// public unicast address is refused: private networks, loopback, link-local (including the
// cloud metadata address 169.254.169.254), carrier-grade NAT, multicast, documentation and
// reserved ranges, and IPv6 forms that embed an IPv4 address.
import { BlockList, isIP } from "node:net"

// Two separate lists: a single BlockList also checks IPv4 addresses against IPv6 rules in their
// IPv4-mapped form, so the "::ffff:0:0/96" rule would block every IPv4 address.
const blockedV4 = new BlockList()
const blockedV6 = new BlockList()

const IPV4_RANGES: [string, number][] = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
]

const IPV6_RANGES: [string, number][] = [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["::ffff:0:0", 96], // IPv4-mapped
  ["::", 96], // IPv4-compatible (deprecated)
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48], // local NAT64
  ["100::", 64], // discard
  ["2001::", 23], // IETF special purpose (includes Teredo)
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local (deprecated)
  ["ff00::", 8], // multicast
]

for (const [network, prefix] of IPV4_RANGES) blockedV4.addSubnet(network, prefix, "ipv4")
for (const [network, prefix] of IPV6_RANGES) blockedV6.addSubnet(network, prefix, "ipv6")

// True when the address must not be contacted. Anything that is not a valid IP is blocked too.
export function isBlockedAddress(address: string): boolean {
  const ip = address.startsWith("[") && address.endsWith("]") ? address.slice(1, -1) : address
  const version = isIP(ip)
  if (version === 4) return blockedV4.check(ip, "ipv4")
  if (version === 6) return blockedV6.check(ip, "ipv6")
  return true
}
