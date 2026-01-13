import { redirect } from "next/navigation";

interface Props {
  params: Promise<{ vertical: string }>;
}

const validVerticals = ['rv', 'boat', 'auto', 'cycle', 'atv', 'snowmobile'];

export default async function VerticalArticlesPage({ params }: Props) {
  const { vertical } = await params;
  
  if (!validVerticals.includes(vertical)) {
    redirect('/articles');
  }
  
  redirect(`/articles?vertical=${vertical}`);
}
