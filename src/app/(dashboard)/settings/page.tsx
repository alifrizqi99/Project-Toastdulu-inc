import { getSettingsPageDataAction } from "@/actions/settings";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const initialData = await getSettingsPageDataAction();

  return <SettingsClient initialData={initialData} />;
}
