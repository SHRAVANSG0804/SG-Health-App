import { revalidatePath } from "next/cache";
import { loadContext } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { Card, Empty, PageHeader } from "@/components/ui";
import { SosPanel } from "./SosPanel";

const KIND_LABEL: Record<string, string> = { hospital: "🏥 Hospital", nurse: "👩‍⚕️ Nurse", caretaker: "🤝 Caretaker", family: "👪 Family", doctor: "🩺 Doctor" };

async function addContact(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("emergency_contacts").insert({
    user_id: user.id,
    kind: String(formData.get("kind")),
    name: String(formData.get("name")),
    phone: String(formData.get("phone")).replace(/[^\d+]/g, ""),
  });
  revalidatePath("/emergency");
}

async function removeContact(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("emergency_contacts").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  revalidatePath("/emergency");
}

async function saveHospital(formData: FormData) {
  "use server";
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").update({
    emergency_hospital: String(formData.get("hospital") ?? ""),
    emergency_hospital_phone: String(formData.get("hospital_phone") ?? "").replace(/[^\d+]/g, ""),
  }).eq("id", user.id);
  revalidatePath("/emergency");
}

export default async function EmergencyPage() {
  const { supabase, user, profile } = await loadContext();
  const { data: contacts } = await supabase.from("emergency_contacts").select("*").eq("user_id", user.id).order("kind");
  const careTeam = (contacts ?? []).filter((c) => c.kind === "nurse" || c.kind === "caretaker" || c.kind === "doctor");

  return (
    <div className="space-y-6">
      <PageHeader title="Emergency" subtitle="Get help fast — hospital, ambulance, nurse or caretaker." />
      <Card title="SOS"><SosPanel contacts={contacts ?? []} hospital={{ name: profile.emergency_hospital, phone: profile.emergency_hospital_phone }} /></Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Nurse / caretaker on call">
          {!careTeam.length ? <Empty>Add a nurse, caretaker or doctor below to call them in one tap.</Empty> : (
            <ul className="space-y-2">
              {careTeam.map((c) => (
                <li key={c.id} className="flex items-center justify-between">
                  <span className="text-sm">{KIND_LABEL[c.kind]} · {c.name}</span>
                  <span className="flex gap-2">
                    <a className="btn px-3 py-1 text-xs" href={`tel:${c.phone}`}>Call</a>
                    <a className="btn-outline px-3 py-1 text-xs" href={`https://wa.me/${c.phone.replace("+", "")}`} target="_blank" rel="noreferrer">WhatsApp</a>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="My preferred hospital">
          <form action={saveHospital} className="space-y-3">
            <input className="input" name="hospital" placeholder="Hospital name" defaultValue={profile.emergency_hospital ?? ""} />
            <input className="input" name="hospital_phone" placeholder="Emergency phone" defaultValue={profile.emergency_hospital_phone ?? ""} />
            <button className="btn">Save</button>
          </form>
        </Card>
      </div>

      <Card title="Emergency contacts">
        <form action={addContact} className="mb-4 grid gap-3 sm:grid-cols-4">
          <select className="input" name="kind">
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input className="input" name="name" placeholder="Name" required />
          <input className="input" name="phone" placeholder="+91 98765 43210" required />
          <button className="btn">Add</button>
        </form>
        {!contacts?.length ? <Empty>No contacts yet.</Empty> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {contacts.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span>{KIND_LABEL[c.kind]} · {c.name} · <a className="text-emerald-700" href={`tel:${c.phone}`}>{c.phone}</a></span>
                <form action={removeContact}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-red-600">Remove</button></form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
