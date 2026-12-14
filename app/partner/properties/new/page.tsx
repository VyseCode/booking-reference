"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, apiErrorMessage } from "@/lib/api-client";
import { AMENITY_IDS, PROPERTY_TYPES } from "@/lib/domain/validation";
import type { PropertyDTO } from "@/lib/domain/types";
import { Button, Card, Checkbox, Field, Input, Select, Textarea } from "@/components/ui";
import { AMENITY_LABELS, PROPERTY_TYPE_LABELS } from "@/lib/utils";

const GRADIENTS = [
  "linear-gradient(135deg,#003580,#0071c5)",
  "linear-gradient(135deg,#0b6e4f,#34a853)",
  "linear-gradient(135deg,#7b2d8b,#c86dd7)",
  "linear-gradient(135deg,#b3541e,#f2a65a)",
  "linear-gradient(135deg,#134e5e,#71b280)",
  "linear-gradient(135deg,#232526,#414345)",
];

export default function NewPropertyPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("hotel");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [stars, setStars] = useState(4);
  const [amenities, setAmenities] = useState<string[]>(["wifi"]);
  const [gradient, setGradient] = useState(GRADIENTS[0]);
  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");
  const [houseRulesText, setHouseRulesText] = useState("");
  const [arrivalInstructions, setArrivalInstructions] = useState("");
  const [quietHours, setQuietHours] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const property = await apiFetch<PropertyDTO>("/api/partner/properties", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          type,
          city: city.trim(),
          country: country.trim(),
          address: address.trim(),
          description: description.trim(),
          stars,
          amenities,
          gradient,
          checkInTime,
          checkOutTime,
          houseRules: houseRulesText.split("\n").map((r) => r.trim()).filter(Boolean),
          arrivalInstructions: arrivalInstructions.trim(),
          quietHours: quietHours.trim(),
        }),
      });
      router.push(`/partner/properties/${property.id}`);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-text-primary">Add a property</h1>
      <p className="mt-1 text-sm text-text-secondary">Tell travelers what makes your place special. You can add rooms next.</p>
      <Card className="mt-5 p-6">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Property name" htmlFor="p-name" required>
            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Harbor Lights Hotel" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Property type" htmlFor="p-type" required>
              <Select id="p-type" value={type} onChange={(e) => setType(e.target.value)}>
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t] ?? t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Star rating" htmlFor="p-stars" required>
              <Select id="p-stars" value={stars} onChange={(e) => setStars(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <option key={s} value={s}>{s} star{s === 1 ? "" : "s"}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City" htmlFor="p-city" required>
              <Input id="p-city" value={city} onChange={(e) => setCity(e.target.value)} required />
            </Field>
            <Field label="Country" htmlFor="p-country" required>
              <Input id="p-country" value={country} onChange={(e) => setCountry(e.target.value)} required />
            </Field>
          </div>
          <Field label="Street address" htmlFor="p-address" required>
            <Input id="p-address" value={address} onChange={(e) => setAddress(e.target.value)} required />
          </Field>
          <Field label="Description" htmlFor="p-desc" required hint="At least 20 characters — sell the experience.">
            <Textarea id="p-desc" value={description} onChange={(e) => setDescription(e.target.value)} required />
          </Field>
          <fieldset>
            <legend className="text-sm font-semibold">Arrival & house rules</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <Field label="Check-in from (HH:MM)" htmlFor="p-checkin" hint="24-hour clock, e.g. 15:00">
                <Input id="p-checkin" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} />
              </Field>
              <Field label="Check-out until (HH:MM)" htmlFor="p-checkout" hint="24-hour clock, e.g. 11:00">
                <Input id="p-checkout" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} />
              </Field>
            </div>
            <div className="mt-4 flex flex-col gap-4">
              <Field label="House rules (one per line)" htmlFor="p-rules" hint="Up to 12 rules, e.g. “No smoking indoors”.">
                <Textarea id="p-rules" value={houseRulesText} onChange={(e) => setHouseRulesText(e.target.value)} placeholder={"No smoking indoors\nQuiet hours after 22:00"} />
              </Field>
              <Field label="Arrival instructions" htmlFor="p-arrival" hint="Lockbox, reception desk, parking — anything guests need to find you.">
                <Textarea id="p-arrival" value={arrivalInstructions} onChange={(e) => setArrivalInstructions(e.target.value)} />
              </Field>
              <Field label="Quiet hours (optional)" htmlFor="p-quiet" hint="e.g. 22:00–07:00">
                <Input id="p-quiet" value={quietHours} onChange={(e) => setQuietHours(e.target.value)} placeholder="22:00–07:00" />
              </Field>
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Facilities</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {AMENITY_IDS.map((a) => (
                <Checkbox
                  key={a}
                  id={`amen-${a}`}
                  label={AMENITY_LABELS[a] ?? a}
                  checked={amenities.includes(a)}
                  onChange={(v) => setAmenities(v ? [...amenities, a] : amenities.filter((x) => x !== a))}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Cover gradient (photo placeholder)</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-label="Choose gradient"
                  aria-pressed={gradient === g}
                  onClick={() => setGradient(g)}
                  className={gradient === g ? "h-10 w-16 rounded-md ring-2 ring-accent ring-offset-2" : "h-10 w-16 rounded-md border border-border-subtle"}
                  style={{ background: g }}
                />
              ))}
            </div>
          </fieldset>
          {error ? <p role="alert" className="text-sm font-medium text-danger">{error}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" variant="accent" loading={busy}>Create property</Button>
            <Button type="button" variant="secondary" onClick={() => router.push("/partner")}>Cancel</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
