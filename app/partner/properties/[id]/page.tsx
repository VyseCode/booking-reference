"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { formatMoney } from "@/lib/domain/pricing";
import type { PropertyDTO, RoomDTO } from "@/lib/domain/types";
import { Badge, Button, Card, Divider, EmptyState, ErrorState, Field, Input, Modal, Select, Skeleton, Textarea, Toast } from "@/components/ui";
import { BedIcon, ChevronLeftIcon, EditIcon, EyeIcon, PlusIcon, TrashIcon, UsersIcon } from "@/components/icons";
import { PropertyGradient } from "@/components/PropertyCard";
import { AMENITY_LABELS } from "@/lib/utils";

interface RoomForm {
  name: string;
  capacity: number;
  beds: string;
  sizeSqm: number;
  nightlyDollars: string;
  totalUnits: number;
  cancellationPolicy: "free" | "partial" | "none";
  breakfastIncluded: boolean;
}

const EMPTY_FORM: RoomForm = {
  name: "",
  capacity: 2,
  beds: "1 queen bed",
  sizeSqm: 24,
  nightlyDollars: "120",
  totalUnits: 3,
  cancellationPolicy: "free",
  breakfastIncluded: false,
};

export default function PartnerPropertyPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const propertyId = params.id;

  const [property, setProperty] = useState<PropertyDTO | null>(null);
  const [rooms, setRooms] = useState<RoomDTO[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [policiesOpen, setPoliciesOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState({ checkInTime: "15:00", checkOutTime: "11:00", houseRulesText: "", arrivalInstructions: "", quietHours: "" });
  const [policyError, setPolicyError] = useState("");
  const [policyBusy, setPolicyBusy] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomDTO | null>(null);
  const [form, setForm] = useState<RoomForm>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const detail = await apiFetch<{ property: PropertyDTO; rooms: RoomDTO[] }>(`/api/properties/${propertyId}`);
      setProperty(detail.property);
      setRooms(detail.rooms);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  function openCreate() {
    setEditingRoom(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setRoomModalOpen(true);
  }

  function openEdit(room: RoomDTO) {
    setEditingRoom(room);
    setForm({
      name: room.name,
      capacity: room.capacity,
      beds: room.beds,
      sizeSqm: room.sizeSqm,
      nightlyDollars: String(room.nightlyCents / 100),
      totalUnits: room.totalUnits,
      cancellationPolicy: room.cancellationPolicy,
      breakfastIncluded: room.breakfastIncluded,
    });
    setFormError("");
    setRoomModalOpen(true);
  }

  async function saveRoom(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setBusy(true);
    const payload = {
      name: form.name.trim(),
      capacity: form.capacity,
      beds: form.beds.trim(),
      sizeSqm: form.sizeSqm,
      nightlyCents: Math.round(Number(form.nightlyDollars) * 100),
      totalUnits: form.totalUnits,
      cancellationPolicy: form.cancellationPolicy,
      breakfastIncluded: form.breakfastIncluded,
    };
    try {
      if (editingRoom) {
        await apiFetch(`/api/partner/rooms/${editingRoom.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        setToast("Room updated.");
      } else {
        await apiFetch("/api/partner/rooms", { method: "POST", body: JSON.stringify({ propertyId, ...payload }) });
        setToast("Room added — it is now bookable.");
      }
      setRoomModalOpen(false);
      await load();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function openPolicies() {
    if (!property) return;
    setPolicyForm({
      checkInTime: property.checkInTime,
      checkOutTime: property.checkOutTime,
      houseRulesText: property.houseRules.join("\n"),
      arrivalInstructions: property.arrivalInstructions,
      quietHours: property.quietHours,
    });
    setPolicyError("");
    setPoliciesOpen(true);
  }

  async function savePolicies(e: React.FormEvent) {
    e.preventDefault();
    setPolicyError("");
    setPolicyBusy(true);
    try {
      await apiFetch(`/api/partner/properties/${propertyId}`, {
        method: "PATCH",
        body: JSON.stringify({
          checkInTime: policyForm.checkInTime,
          checkOutTime: policyForm.checkOutTime,
          houseRules: policyForm.houseRulesText.split("\n").map((r) => r.trim()).filter(Boolean),
          arrivalInstructions: policyForm.arrivalInstructions.trim(),
          quietHours: policyForm.quietHours.trim(),
        }),
      });
      setToast("Arrival policies updated — travelers see them on the listing and in My trips.");
      setPoliciesOpen(false);
      await load();
    } catch (err) {
      setPolicyError(apiErrorMessage(err));
    } finally {
      setPolicyBusy(false);
    }
  }

  async function deleteRoom(room: RoomDTO) {
    if (!window.confirm(`Delete room "${room.name}"? Existing bookings keep their snapshot.`)) return;
    try {
      await apiFetch(`/api/partner/rooms/${room.id}`, { method: "DELETE" });
      setToast("Room deleted.");
      await load();
    } catch (err) {
      setToast(apiErrorMessage(err));
    }
  }

  async function deleteProperty() {
    if (!window.confirm("Delete this property and all its rooms? This cannot be undone.")) return;
    try {
      await apiFetch(`/api/partner/properties/${propertyId}`, { method: "DELETE" });
      router.push("/partner");
    } catch (err) {
      setToast(apiErrorMessage(err));
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!property) return <Skeleton className="h-80" />;

  return (
    <div>
      <Link href="/partner" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
        <ChevronLeftIcon size={16} /> Partner dashboard
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{property.name}</h1>
          <p className="text-sm text-text-secondary">{property.address}, {property.city}, {property.country}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={openPolicies}><EditIcon size={14} /> Arrival & rules</Button>
          <Link href={`/properties/${property.id}`}>
            <Button variant="secondary" size="sm"><EyeIcon size={14} /> View listing</Button>
          </Link>
          <Button variant="danger" size="sm" onClick={deleteProperty}><TrashIcon size={14} /> Delete property</Button>
        </div>
      </div>

      <Card className="mt-4 overflow-hidden">
        <PropertyGradient gradient={property.gradient} name={property.name} className="h-36" />
        <div className="p-4">
          <p className="text-sm text-text-secondary">{property.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {property.amenities.map((a) => (
              <Badge key={a} tone="neutral">{AMENITY_LABELS[a] ?? a}</Badge>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-text-secondary">
            <span className="font-semibold text-text-primary">Check-in from {property.checkInTime}</span> · check-out until {property.checkOutTime}
            {property.quietHours ? ` · quiet hours ${property.quietHours}` : ""}
          </p>
          {property.houseRules.length ? (
            <p className="mt-1 text-[13px] text-text-secondary">
              <span className="font-semibold text-text-primary">House rules:</span> {property.houseRules.join(" · ")}
            </p>
          ) : null}
          {property.arrivalInstructions ? <p className="mt-1 text-[13px] text-text-secondary">{property.arrivalInstructions}</p> : null}
        </div>
      </Card>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-lg font-bold text-text-primary">Rooms ({rooms.length})</h2>
        <Button variant="accent" size="sm" onClick={openCreate}><PlusIcon size={14} /> Add room</Button>
      </div>

      {rooms.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={<BedIcon size={36} />}
            title="No rooms yet"
            message="Add at least one room so travelers can book this property."
            action={<Button variant="accent" size="sm" onClick={openCreate}>Add your first room</Button>}
          />
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {rooms.map((room) => (
            <Card key={room.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-bold text-text-primary">{room.name}</p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-text-secondary">
                  <span className="inline-flex items-center gap-1"><UsersIcon size={13} /> Sleeps {room.capacity}</span>
                  <span className="inline-flex items-center gap-1"><BedIcon size={13} /> {room.beds}</span>
                  <span>{room.sizeSqm} m²</span>
                  <span>{room.totalUnits} unit(s)</span>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="font-semibold">{formatMoney(room.nightlyCents)}/night</span>
                  <Badge tone={room.cancellationPolicy === "free" ? "success" : room.cancellationPolicy === "partial" ? "warning" : "danger"}>
                    {room.cancellationPolicy === "free" ? "Free cancellation" : room.cancellationPolicy === "partial" ? "Partial refund" : "Non-refundable"}
                  </Badge>
                  {room.breakfastIncluded ? <Badge tone="success">Breakfast included</Badge> : null}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => openEdit(room)}><EditIcon size={14} /> Edit</Button>
                <Button variant="ghost" size="sm" className="text-danger hover:bg-danger-bg" onClick={() => deleteRoom(room)}><TrashIcon size={14} /> Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={policiesOpen} onClose={() => setPoliciesOpen(false)} title="Arrival & house rules" wide>
        <form onSubmit={savePolicies} className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Check-in from (HH:MM)" htmlFor="pol-checkin" hint="24-hour clock, e.g. 15:00">
              <Input id="pol-checkin" type="time" value={policyForm.checkInTime} onChange={(e) => setPolicyForm({ ...policyForm, checkInTime: e.target.value })} />
            </Field>
            <Field label="Check-out until (HH:MM)" htmlFor="pol-checkout" hint="24-hour clock, e.g. 11:00">
              <Input id="pol-checkout" type="time" value={policyForm.checkOutTime} onChange={(e) => setPolicyForm({ ...policyForm, checkOutTime: e.target.value })} />
            </Field>
          </div>
          <Field label="House rules (one per line)" htmlFor="pol-rules" hint="Up to 12 rules.">
            <Textarea id="pol-rules" value={policyForm.houseRulesText} onChange={(e) => setPolicyForm({ ...policyForm, houseRulesText: e.target.value })} />
          </Field>
          <Field label="Arrival instructions" htmlFor="pol-arrival" hint="Lockbox, reception desk, parking…">
            <Textarea id="pol-arrival" value={policyForm.arrivalInstructions} onChange={(e) => setPolicyForm({ ...policyForm, arrivalInstructions: e.target.value })} />
          </Field>
          <Field label="Quiet hours (optional)" htmlFor="pol-quiet" hint="e.g. 22:00–07:00">
            <Input id="pol-quiet" value={policyForm.quietHours} onChange={(e) => setPolicyForm({ ...policyForm, quietHours: e.target.value })} placeholder="22:00–07:00" />
          </Field>
          {policyError ? <p role="alert" className="text-sm font-medium text-danger">{policyError}</p> : null}
          <Divider />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPoliciesOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" loading={policyBusy}>Save policies</Button>
          </div>
        </form>
      </Modal>

      <Modal open={roomModalOpen} onClose={() => setRoomModalOpen(false)} title={editingRoom ? "Edit room" : "Add room"} wide>
        <form onSubmit={saveRoom} className="flex flex-col gap-4" noValidate>
          <Field label="Room name" htmlFor="r-name" required>
            <Input id="r-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Deluxe King Room" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sleeps (guests)" htmlFor="r-cap" required>
              <Input id="r-cap" type="number" min={1} max={16} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} required />
            </Field>
            <Field label="Beds" htmlFor="r-beds" required>
              <Input id="r-beds" value={form.beds} onChange={(e) => setForm({ ...form, beds: e.target.value })} required />
            </Field>
            <Field label="Size (m²)" htmlFor="r-size" required>
              <Input id="r-size" type="number" min={8} max={1000} value={form.sizeSqm} onChange={(e) => setForm({ ...form, sizeSqm: Number(e.target.value) })} required />
            </Field>
            <Field label="Price per night ($)" htmlFor="r-price" required>
              <Input id="r-price" type="number" min={1} step="0.01" value={form.nightlyDollars} onChange={(e) => setForm({ ...form, nightlyDollars: e.target.value })} required />
            </Field>
            <Field label="Units available" htmlFor="r-units" required hint="How many identical rooms you can sell per night.">
              <Input id="r-units" type="number" min={1} max={200} value={form.totalUnits} onChange={(e) => setForm({ ...form, totalUnits: Number(e.target.value) })} required />
            </Field>
            <Field label="Cancellation policy" htmlFor="r-policy" required>
              <Select id="r-policy" value={form.cancellationPolicy} onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value as RoomForm["cancellationPolicy"] })}>
                <option value="free">Free cancellation (until 2 days before)</option>
                <option value="partial">Partial refund (50% until 7 days before)</option>
                <option value="none">Non-refundable</option>
              </Select>
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" checked={form.breakfastIncluded} onChange={(e) => setForm({ ...form, breakfastIncluded: e.target.checked })} className="h-4.5 w-4.5 accent-accent" />
            Breakfast included
          </label>
          {formError ? <p role="alert" className="text-sm font-medium text-danger">{formError}</p> : null}
          <Divider />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRoomModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" loading={busy}>{editingRoom ? "Save changes" : "Add room"}</Button>
          </div>
        </form>
      </Modal>

      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
