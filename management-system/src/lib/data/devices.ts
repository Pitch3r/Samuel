import "server-only";
import { deleteDoc, findDocs, getDoc, inTransaction, saveDoc, updateDoc } from "@/lib/data/db";
import { T, nowISO } from "@/lib/data/core";
import type { DeviceStatus } from "@/lib/constants";
import type { Device, DeviceDetails } from "@/lib/types";

export async function getDevice(id: string) {
  return getDoc(T.devices, id);
}

export async function listDevices(): Promise<Device[]> {
  const devices = await findDocs(T.devices);
  const order: Record<DeviceStatus, number> = { pending: 0, approved: 1, blocked: 2 };
  return devices.sort((a, b) => order[a.status] - order[b.status] || b.lastSeenAt.localeCompare(a.lastSeenAt));
}

/** Every computer that lists the employee, whatever its status. */
export async function devicesFor(uid: string) {
  return (await findDocs(T.devices)).filter((device) => device.assignedUids.includes(uid));
}

/** Approved computers an employee is bound to. */
export async function approvedDevicesFor(uid: string) {
  return (await devicesFor(uid)).filter((device) => device.status === "approved");
}

export function deviceAllows(device: Device, uid: string) {
  return device.status === "approved" && (device.assignedUids.length === 0 || device.assignedUids.includes(uid));
}

type Seen = { ip: string; uid: string | null; userName: string; details: DeviceDetails };

/** Creates the device record on first contact, or refreshes what we know about it. */
export async function recordDeviceSeen(id: string, seen: Seen, create: Partial<Device> = {}) {
  const now = nowISO();
  return inTransaction(async (conn) => {
    const existing = await getDoc(T.devices, id, { conn, lock: true });
    if (!existing) {
      const device: Device = {
        id,
        label: `${seen.details.browser} on ${seen.details.os}`,
        status: "pending",
        assignedUids: [],
        details: seen.details,
        firstSeenAt: now,
        lastSeenAt: now,
        lastIp: seen.ip,
        lastUid: seen.uid,
        lastUserName: seen.userName,
        requestedBy: seen.uid,
        requestedByName: seen.userName,
        approvedBy: null,
        approvedAt: null,
        registeredVia: "request",
        ...create,
      };
      await saveDoc(T.devices, device, conn);
      return device;
    }
    const next: Device = { ...existing, details: seen.details, lastSeenAt: now, lastIp: seen.ip, lastUid: seen.uid, lastUserName: seen.userName };
    await saveDoc(T.devices, next, conn);
    return next;
  });
}

/**
 * Binds a computer to an employee on their first sign-in, unless they already
 * have `max` computers. Blocked computers still count, so blocking a computer
 * never frees a slot: the administrator frees it with "Unlock computer binding".
 * The device rows are locked, so two sign-ins cannot both bind.
 */
export async function bindDeviceOnFirstSignIn(id: string, uid: string, userName: string, max: number) {
  return inTransaction(async (conn) => {
    const all = await findDocs(T.devices, {}, { conn, lock: true });
    const held = all.filter((device) => device.assignedUids.includes(uid) && device.status !== "pending" && device.id !== id);
    if (held.length >= max) return { ok: false as const, reason: "device-limit" as const };
    const device = all.find((item) => item.id === id);
    if (!device) return { ok: false as const, reason: "device-pending" as const };
    if (device.status === "blocked") return { ok: false as const, reason: "device-blocked" as const };
    if (device.status === "approved" && device.assignedUids.length && !device.assignedUids.includes(uid)) {
      return { ok: false as const, reason: "device-other-user" as const };
    }
    await saveDoc(
      T.devices,
      {
        ...device,
        status: "approved",
        assignedUids: [...new Set([...device.assignedUids, uid])],
        approvedBy: uid,
        approvedAt: nowISO(),
        registeredVia: "first-sign-in",
        label: device.label.includes(" on ") ? `${userName}'s office computer` : device.label,
      },
      conn,
    );
    return { ok: true as const };
  });
}

export async function updateDevice(
  id: string,
  patch: Partial<Pick<Device, "label" | "status" | "assignedUids" | "approvedBy" | "approvedAt" | "registeredVia">>,
) {
  await updateDoc(T.devices, id, patch);
}

export async function deleteDevice(id: string) {
  await deleteDoc(T.devices, id);
}

/**
 * Removes an employee from every computer, so their next sign-in can bind
 * afresh. A computer left with nobody goes back to "waiting for approval"
 * (blocked ones stay blocked), so it never turns into one any employee can use.
 */
export async function unbindEmployee(uid: string) {
  await inTransaction(async (conn) => {
    const devices = (await findDocs(T.devices, {}, { conn, lock: true })).filter((device) => device.assignedUids.includes(uid));
    for (const device of devices) {
      const remaining = device.assignedUids.filter((id) => id !== uid);
      const status = remaining.length || device.status === "blocked" ? device.status : "pending";
      await saveDoc(T.devices, { ...device, assignedUids: remaining, status }, conn);
    }
  });
}
