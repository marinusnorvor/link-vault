import { describe, expect, it } from "vitest"
import { isBlockedAddress } from "./address"

describe("isBlockedAddress", () => {
  it("blocks private, loopback, link-local and other internal IPv4 ranges", () => {
    for (const ip of [
      "127.0.0.1", "127.255.255.254", "10.0.0.1", "10.255.255.255", "172.16.0.1", "172.31.255.255",
      "192.168.0.1", "192.168.255.255", "169.254.169.254", "169.254.0.1", "100.64.0.1", "100.127.255.255",
      "0.0.0.0", "0.1.2.3", "224.0.0.1", "239.255.255.255", "255.255.255.255", "240.0.0.1",
      "192.0.2.1", "198.51.100.7", "203.0.113.9", "198.18.0.1", "192.0.0.8",
    ]) {
      expect(isBlockedAddress(ip), ip).toBe(true)
    }
  })

  it("allows ordinary public IPv4 addresses", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.15.255.255", "172.32.0.1", "100.63.255.255", "100.128.0.1", "11.0.0.1", "192.169.0.1"]) {
      expect(isBlockedAddress(ip), ip).toBe(false)
    }
  })

  it("blocks internal IPv6 ranges and IPv6 forms that hide an IPv4 address", () => {
    for (const ip of [
      "::1", "::", "[::1]", "fe80::1", "fe80::abcd:1234", "fc00::1", "fd12:3456:789a::1", "ff02::1", "fec0::1",
      "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:169.254.169.254", "::ffff:10.0.0.1", "::127.0.0.1",
      "64:ff9b::7f00:1", "64:ff9b::a9fe:a9fe", "2002:7f00:1::", "2001:db8::1", "2001::1", "100::1",
    ]) {
      expect(isBlockedAddress(ip), ip).toBe(true)
    }
  })

  it("allows ordinary public IPv6 addresses", () => {
    for (const ip of ["2606:4700:4700::1111", "2001:4860:4860::8888", "2a00:1450:4001:82a::200e"]) {
      expect(isBlockedAddress(ip), ip).toBe(false)
    }
  })

  it("blocks anything that is not an IP address", () => {
    for (const value of ["localhost", "example.com", "", "127.1", "0x7f000001", "2130706433", "1.2.3.4.5"]) {
      expect(isBlockedAddress(value), value).toBe(true)
    }
  })
})
