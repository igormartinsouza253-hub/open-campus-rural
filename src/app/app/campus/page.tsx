import { CampusHub } from "@/components/campus-hub";
import { PageHeading } from "@/components/page-heading";
import { getCampusData } from "@/lib/campus";

export default async function CampusPage() {
  const data = await getCampusData();
  return <div>
    <PageHeading
      eyebrow="Vida no campus"
      title="Campus"
      description="Alimentação, transporte, localização e serviços de apoio do campus em uma central prática."
    />
    <CampusHub initialData={data} />
  </div>;
}
