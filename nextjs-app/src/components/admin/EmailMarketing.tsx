import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { 
  Mail, Users, Send, FileText, BarChart3, Settings, 
  Plus, Upload, Trash2, Eye, PlayCircle, PauseCircle,
  RefreshCw, ListPlus, Search, Filter
} from "lucide-react";

interface Contact {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  company: string | null;
  status: string;
  created_at: string;
}

interface MarketingList {
  id: string;
  name: string;
  description: string | null;
  subscriber_count: number;
  created_at: string;
}

interface Campaign {
  id: string;
  name: string;
  subject: string | null;
  from_email: string;
  from_name: string | null;
  status: string;
  created_at: string;
  sent_at: string | null;
}

interface Template {
  id: string;
  name: string;
  subject: string | null;
  created_at: string;
}

interface Segment {
  id: string;
  name: string;
  description: string | null;
  contact_count: number;
  created_at: string;
}

interface AnalyticsData {
  total_contacts: number;
  emails_sent: number;
  emails_delivered: number;
  emails_opened: number;
  emails_clicked: number;
  emails_bounced: number;
  open_rate: number;
  click_rate: number;
  bounce_rate: number;
  delivery_rate: number;
}

interface WorkerStatus {
  running: boolean;
  batchSize: number;
  delayBetweenBatches: number;
  workerInterval: number;
}

function ContactsTab() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newContact, setNewContact] = useState({ email: "", first_name: "", last_name: "", phone: "", company: "" });
  
  const { data: contacts = [], isLoading, refetch } = useQuery<Contact[]>({
    queryKey: ["/api/admin/marketing/contacts"],
  });

  const createContactMutation = useMutation({
    mutationFn: async (data: typeof newContact) => {
      return apiRequest("POST", "/api/admin/marketing/contacts", data);
    },
    onSuccess: () => {
      toast({ title: "Contact created successfully" });
      setDialogOpen(false);
      setNewContact({ email: "", first_name: "", last_name: "", phone: "", company: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/contacts"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create contact", description: error.message, variant: "destructive" });
    },
  });

  const deleteContactMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/marketing/contacts/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Contact deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/contacts"] });
    },
  });

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/admin/marketing/contacts/import", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();
      
      if (response.ok) {
        toast({
          title: "Import completed",
          description: `Created: ${result.created}, Updated: ${result.updated}, Skipped: ${result.skipped}`,
        });
        refetch();
      } else {
        toast({ title: "Import failed", description: result.error, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Import failed", variant: "destructive" });
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const filteredContacts = contacts.filter((c) =>
    c.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.first_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
    (c.last_name?.toLowerCase() || "").includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="input-search-contacts"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".csv"
            ref={fileInputRef}
            onChange={handleImportCSV}
            className="hidden"
          />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} data-testid="button-import-contacts">
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-contact">
                <Plus className="h-4 w-4 mr-2" />
                Add Contact
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Contact</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Email *</Label>
                  <Input
                    value={newContact.email}
                    onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                    placeholder="email@example.com"
                    data-testid="input-contact-email"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>First Name</Label>
                    <Input
                      value={newContact.first_name}
                      onChange={(e) => setNewContact({ ...newContact, first_name: e.target.value })}
                      data-testid="input-contact-first-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name</Label>
                    <Input
                      value={newContact.last_name}
                      onChange={(e) => setNewContact({ ...newContact, last_name: e.target.value })}
                      data-testid="input-contact-last-name"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={newContact.phone}
                    onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                    data-testid="input-contact-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Company</Label>
                  <Input
                    value={newContact.company}
                    onChange={(e) => setNewContact({ ...newContact, company: e.target.value })}
                    data-testid="input-contact-company"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button
                  onClick={() => createContactMutation.mutate(newContact)}
                  disabled={!newContact.email || createContactMutation.isPending}
                  data-testid="button-save-contact"
                >
                  {createContactMutation.isPending ? "Saving..." : "Save Contact"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading contacts...</div>
          ) : filteredContacts.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {searchTerm ? "No contacts found matching your search" : "No contacts yet. Add your first contact or import a CSV file."}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredContacts.map((contact) => (
                  <TableRow key={contact.id} data-testid={`row-contact-${contact.id}`}>
                    <TableCell className="font-medium">{contact.email}</TableCell>
                    <TableCell>{[contact.first_name, contact.last_name].filter(Boolean).join(" ") || "-"}</TableCell>
                    <TableCell>{contact.company || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={contact.status === "active" ? "default" : "secondary"}>
                        {contact.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(contact.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteContactMutation.mutate(contact.id)}
                        data-testid={`button-delete-contact-${contact.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CampaignsTab() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    name: "",
    subject: "",
    from_email: "",
    from_name: "",
    html_content: "",
    segment_id: "",
  });

  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/admin/marketing/campaigns"],
  });

  const { data: segments = [] } = useQuery<Segment[]>({
    queryKey: ["/api/admin/marketing/segments"],
  });

  const createCampaignMutation = useMutation({
    mutationFn: async (data: typeof newCampaign) => {
      return apiRequest("POST", "/api/admin/marketing/campaigns", data);
    },
    onSuccess: () => {
      toast({ title: "Campaign created successfully" });
      setDialogOpen(false);
      setNewCampaign({ name: "", subject: "", from_email: "", from_name: "", html_content: "", segment_id: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/campaigns"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create campaign", description: error.message, variant: "destructive" });
    },
  });

  const queueCampaignMutation = useMutation({
    mutationFn: async ({ id, segment_id }: { id: string; segment_id?: string }) => {
      return apiRequest("POST", `/api/admin/marketing/campaigns/${id}/queue`, { segment_id });
    },
    onSuccess: (data: any) => {
      toast({ title: "Campaign queued", description: `${data.recipients_queued} recipients queued for sending` });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/campaigns"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to queue campaign", description: error.message, variant: "destructive" });
    },
  });

  const deleteCampaignMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/marketing/campaigns/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Campaign deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/campaigns"] });
    },
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft": return "secondary";
      case "queued": return "outline";
      case "sending": return "default";
      case "sent": return "default";
      default: return "secondary";
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Email Campaigns</h3>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-campaign">
              <Plus className="h-4 w-4 mr-2" />
              Create Campaign
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Campaign</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
              <div className="space-y-2">
                <Label>Campaign Name *</Label>
                <Input
                  value={newCampaign.name}
                  onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
                  placeholder="Monthly Newsletter"
                  data-testid="input-campaign-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Subject Line *</Label>
                <Input
                  value={newCampaign.subject}
                  onChange={(e) => setNewCampaign({ ...newCampaign, subject: e.target.value })}
                  placeholder="Your subject line here"
                  data-testid="input-campaign-subject"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>From Email *</Label>
                  <Input
                    value={newCampaign.from_email}
                    onChange={(e) => setNewCampaign({ ...newCampaign, from_email: e.target.value })}
                    placeholder="noreply@example.com"
                    data-testid="input-campaign-from-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>From Name</Label>
                  <Input
                    value={newCampaign.from_name}
                    onChange={(e) => setNewCampaign({ ...newCampaign, from_name: e.target.value })}
                    placeholder="Your Company"
                    data-testid="input-campaign-from-name"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Target Segment</Label>
                <Select
                  value={newCampaign.segment_id}
                  onValueChange={(value) => setNewCampaign({ ...newCampaign, segment_id: value })}
                >
                  <SelectTrigger data-testid="select-campaign-segment">
                    <SelectValue placeholder="Select a segment" />
                  </SelectTrigger>
                  <SelectContent>
                    {segments.map((segment) => (
                      <SelectItem key={segment.id} value={segment.id}>
                        {segment.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Email Content (HTML)</Label>
                <Textarea
                  value={newCampaign.html_content}
                  onChange={(e) => setNewCampaign({ ...newCampaign, html_content: e.target.value })}
                  placeholder="<html><body>Your email content here...</body></html>"
                  rows={8}
                  data-testid="textarea-campaign-content"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={() => createCampaignMutation.mutate(newCampaign)}
                disabled={!newCampaign.name || !newCampaign.subject || !newCampaign.from_email || createCampaignMutation.isPending}
                data-testid="button-save-campaign"
              >
                {createCampaignMutation.isPending ? "Creating..." : "Create Campaign"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading campaigns...</div>
          ) : campaigns.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No campaigns yet. Create your first email campaign.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map((campaign) => (
                  <TableRow key={campaign.id} data-testid={`row-campaign-${campaign.id}`}>
                    <TableCell className="font-medium">{campaign.name}</TableCell>
                    <TableCell>{campaign.subject || "-"}</TableCell>
                    <TableCell className="text-sm">
                      {campaign.from_name ? `${campaign.from_name} <${campaign.from_email}>` : campaign.from_email}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(campaign.status)}>{campaign.status}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(campaign.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {campaign.status === "draft" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => queueCampaignMutation.mutate({ id: campaign.id })}
                            title="Queue for sending"
                            data-testid={`button-queue-campaign-${campaign.id}`}
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                        )}
                        {campaign.status === "draft" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteCampaignMutation.mutate(campaign.id)}
                            data-testid={`button-delete-campaign-${campaign.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TemplatesTab() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newTemplate, setNewTemplate] = useState({ name: "", subject: "", html_body: "" });

  const { data: templates = [], isLoading } = useQuery<Template[]>({
    queryKey: ["/api/admin/marketing/templates"],
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: typeof newTemplate) => {
      return apiRequest("POST", "/api/admin/marketing/templates", data);
    },
    onSuccess: () => {
      toast({ title: "Template created successfully" });
      setDialogOpen(false);
      setNewTemplate({ name: "", subject: "", html_body: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/templates"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create template", description: error.message, variant: "destructive" });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/marketing/templates/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Template deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/templates"] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Email Templates</h3>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-template">
              <Plus className="h-4 w-4 mr-2" />
              Create Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Template</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Template Name *</Label>
                <Input
                  value={newTemplate.name}
                  onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                  placeholder="Welcome Email"
                  data-testid="input-template-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Default Subject</Label>
                <Input
                  value={newTemplate.subject}
                  onChange={(e) => setNewTemplate({ ...newTemplate, subject: e.target.value })}
                  placeholder="Welcome to our platform!"
                  data-testid="input-template-subject"
                />
              </div>
              <div className="space-y-2">
                <Label>HTML Content *</Label>
                <Textarea
                  value={newTemplate.html_body}
                  onChange={(e) => setNewTemplate({ ...newTemplate, html_body: e.target.value })}
                  placeholder="<html><body>Your template content...</body></html>"
                  rows={10}
                  data-testid="textarea-template-content"
                />
                <p className="text-sm text-muted-foreground">
                  Available merge tags: {"{{first_name}}"}, {"{{last_name}}"}, {"{{email}}"}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={() => createTemplateMutation.mutate(newTemplate)}
                disabled={!newTemplate.name || !newTemplate.html_body || createTemplateMutation.isPending}
                data-testid="button-save-template"
              >
                {createTemplateMutation.isPending ? "Creating..." : "Create Template"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading templates...</div>
          ) : templates.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No templates yet. Create your first email template.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id} data-testid={`row-template-${template.id}`}>
                    <TableCell className="font-medium">{template.name}</TableCell>
                    <TableCell>{template.subject || "-"}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(template.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteTemplateMutation.mutate(template.id)}
                        data-testid={`button-delete-template-${template.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SegmentsTab() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newSegment, setNewSegment] = useState({ name: "", description: "" });

  const { data: segments = [], isLoading } = useQuery<Segment[]>({
    queryKey: ["/api/admin/marketing/segments"],
  });

  const createSegmentMutation = useMutation({
    mutationFn: async (data: typeof newSegment) => {
      return apiRequest("POST", "/api/admin/marketing/segments", {
        ...data,
        filter_criteria: { type: "AND", rules: [{ field: "status", op: "=", value: "active" }] },
      });
    },
    onSuccess: () => {
      toast({ title: "Segment created successfully" });
      setDialogOpen(false);
      setNewSegment({ name: "", description: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/segments"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to create segment", description: error.message, variant: "destructive" });
    },
  });

  const deleteSegmentMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/admin/marketing/segments/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Segment deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/marketing/segments"] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Audience Segments</h3>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-segment">
              <Plus className="h-4 w-4 mr-2" />
              Create Segment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Segment</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Segment Name *</Label>
                <Input
                  value={newSegment.name}
                  onChange={(e) => setNewSegment({ ...newSegment, name: e.target.value })}
                  placeholder="Active Subscribers"
                  data-testid="input-segment-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={newSegment.description}
                  onChange={(e) => setNewSegment({ ...newSegment, description: e.target.value })}
                  placeholder="Describe this segment..."
                  rows={3}
                  data-testid="textarea-segment-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={() => createSegmentMutation.mutate(newSegment)}
                disabled={!newSegment.name || createSegmentMutation.isPending}
                data-testid="button-save-segment"
              >
                {createSegmentMutation.isPending ? "Creating..." : "Create Segment"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading segments...</div>
          ) : segments.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No segments yet. Create your first audience segment.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Contacts</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {segments.map((segment) => (
                  <TableRow key={segment.id} data-testid={`row-segment-${segment.id}`}>
                    <TableCell className="font-medium">{segment.name}</TableCell>
                    <TableCell className="text-muted-foreground">{segment.description || "-"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{segment.contact_count}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(segment.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteSegmentMutation.mutate(segment.id)}
                        data-testid={`button-delete-segment-${segment.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AnalyticsTab() {
  const { data: analytics, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["/api/admin/marketing/analytics/overview"],
  });

  const stats = [
    { label: "Total Contacts", value: analytics?.total_contacts || 0, icon: Users },
    { label: "Emails Sent", value: analytics?.emails_sent || 0, icon: Send },
    { label: "Emails Opened", value: analytics?.emails_opened || 0, icon: Eye },
    { label: "Open Rate", value: `${analytics?.open_rate || 0}%`, icon: BarChart3 },
    { label: "Click Rate", value: `${analytics?.click_rate || 0}%`, icon: BarChart3 },
    { label: "Bounce Rate", value: `${analytics?.bounce_rate || 0}%`, icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-medium">Email Analytics (Last 30 Days)</h3>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-8">Loading analytics...</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {stats.map((stat, index) => (
            <Card key={index}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <stat.icon className="h-4 w-4" />
                  <span className="text-sm">{stat.label}</span>
                </div>
                <div className="text-2xl font-bold" data-testid={`text-analytics-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}>
                  {stat.value}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function SettingsTab() {
  const { toast } = useToast();

  const { data: workerStatus, refetch: refetchWorker } = useQuery<WorkerStatus>({
    queryKey: ["/api/admin/marketing/worker/status"],
    refetchInterval: 5000,
  });

  const startWorkerMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/admin/marketing/worker/start");
    },
    onSuccess: () => {
      toast({ title: "Email worker started" });
      refetchWorker();
    },
  });

  const stopWorkerMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/admin/marketing/worker/stop");
    },
    onSuccess: () => {
      toast({ title: "Email worker stopped" });
      refetchWorker();
    },
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Email Queue Worker
          </CardTitle>
          <CardDescription>
            The email queue worker processes pending emails and sends them via AWS SES.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Worker Status</p>
              <p className="text-sm text-muted-foreground">
                {workerStatus?.running ? "The worker is currently running and processing emails." : "The worker is stopped."}
              </p>
            </div>
            <Badge variant={workerStatus?.running ? "default" : "secondary"}>
              {workerStatus?.running ? "Running" : "Stopped"}
            </Badge>
          </div>

          <div className="flex gap-2">
            {workerStatus?.running ? (
              <Button
                variant="destructive"
                onClick={() => stopWorkerMutation.mutate()}
                disabled={stopWorkerMutation.isPending}
                data-testid="button-stop-worker"
              >
                <PauseCircle className="h-4 w-4 mr-2" />
                Stop Worker
              </Button>
            ) : (
              <Button
                onClick={() => startWorkerMutation.mutate()}
                disabled={startWorkerMutation.isPending}
                data-testid="button-start-worker"
              >
                <PlayCircle className="h-4 w-4 mr-2" />
                Start Worker
              </Button>
            )}
            <Button variant="outline" onClick={() => refetchWorker()} data-testid="button-refresh-worker">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>

          {workerStatus && (
            <div className="grid grid-cols-3 gap-4 pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Batch Size</p>
                <p className="font-medium">{workerStatus.batchSize} emails</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Delay Between Batches</p>
                <p className="font-medium">{workerStatus.delayBetweenBatches / 1000}s</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Check Interval</p>
                <p className="font-medium">{workerStatus.workerInterval / 1000}s</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AWS SES Configuration</CardTitle>
          <CardDescription>
            Configure your AWS SES credentials to enable email sending.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              Required environment variables:
            </div>
            <ul className="list-disc list-inside text-sm space-y-1 text-muted-foreground">
              <li>AWS_ACCESS_KEY_ID</li>
              <li>AWS_SECRET_ACCESS_KEY</li>
              <li>AWS_REGION</li>
              <li>SES_SENDER (verified email address)</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function EmailMarketing() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Mail className="h-6 w-6" />
          Email Marketing
        </h2>
        <p className="text-muted-foreground">
          Manage contacts, create campaigns, and track email performance.
        </p>
      </div>

      <Tabs defaultValue="contacts" className="space-y-4">
        <TabsList className="grid grid-cols-6 w-full max-w-3xl">
          <TabsTrigger value="contacts" className="flex items-center gap-1" data-testid="tab-contacts">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Contacts</span>
          </TabsTrigger>
          <TabsTrigger value="segments" className="flex items-center gap-1" data-testid="tab-segments">
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Segments</span>
          </TabsTrigger>
          <TabsTrigger value="campaigns" className="flex items-center gap-1" data-testid="tab-campaigns">
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Campaigns</span>
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-1" data-testid="tab-templates">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Templates</span>
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-1" data-testid="tab-analytics">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Analytics</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex items-center gap-1" data-testid="tab-settings">
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Settings</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="contacts">
          <ContactsTab />
        </TabsContent>
        <TabsContent value="segments">
          <SegmentsTab />
        </TabsContent>
        <TabsContent value="campaigns">
          <CampaignsTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
        <TabsContent value="analytics">
          <AnalyticsTab />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
