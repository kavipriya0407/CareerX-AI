import React, { useState, useEffect } from 'react';
import {
  FileText,
  Sparkles,
  Download,
  Plus,
  Trash2,
  Eye,
  Edit3,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import CollegeAutocomplete from '../components/CollegeAutocomplete';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const EMPTY_EDUCATION = { degree: '', institution: '', graduation_year: '', gpa: '' };
const EMPTY_PROJECT = { title: '', technologies: '', description: '' };
const EMPTY_EXPERIENCE = { role: '', company: '', duration: '', summary: '' };

const TEMPLATE_OPTIONS = [
  { id: 'modern', name: 'Modern Violet', accentText: 'text-violet-700', accentBorder: 'border-violet-600', previewBar: 'bg-violet-600' },
  { id: 'classic', name: 'Classic Navy', accentText: 'text-[#14133B]', accentBorder: 'border-[#14133B]', previewBar: 'bg-[#14133B]' },
  { id: 'minimal', name: 'Clean Minimal', accentText: 'text-slate-900', accentBorder: 'border-slate-900', previewBar: 'bg-slate-700' },
];

const ResumeBuilderPage = () => {
  const { user } = useAuth();

  const [mobileTab, setMobileTab] = useState('edit'); // 'edit' | 'preview'
  const [selectedTemplate, setSelectedTemplate] = useState('modern');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [enhancingKey, setEnhancingKey] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: '',
    location: '',
    github_url: user?.github_url || '',
    linkedin_url: '',
    target_role: '',
    summary: user?.bio || '',
    technical_skills_text: '',
    soft_skills_text: '',
    certifications_text: '',
    education: [
      {
        degree: user?.major || '',
        institution: user?.university || '',
        graduation_year: user?.graduation_year ? String(user.graduation_year) : '',
        gpa: '',
      },
    ],
    projects: [{ ...EMPTY_PROJECT }],
    experience: [{ ...EMPTY_EXPERIENCE }],
  });

  useEffect(() => {
    importFromProfileAndResume(true);
  }, []);

  const importFromProfileAndResume = async (silent = false) => {
    if (!silent) setImporting(true);
    setError('');
    try {
      const [meRes, skillsRes, historyRes] = await Promise.allSettled([
        api.get('/auth/me', { timeout: 15000 }),
        api.get('/skills/my-skills', { timeout: 15000 }),
        api.get('/resume/history', { timeout: 15000 }),
      ]);

      const profile = meRes.status === 'fulfilled' ? meRes.value.data : user;
      const dbSkills = skillsRes.status === 'fulfilled' ? skillsRes.value.data || [] : [];
      const history = historyRes.status === 'fulfilled' ? historyRes.value.data || [] : [];

      let latestAnalysis = null;
      if (history.length > 0 && history[0]?.id) {
        try {
          const latestRes = await api.get(`/resume/${history[0].id}`, { timeout: 15000 });
          latestAnalysis = latestRes.data?.structured_analysis || null;
        } catch {
          latestAnalysis = null;
        }
      }

      const techFromDb = dbSkills.filter((s) => s.category !== 'Soft Skill').map((s) => s.name);
      const softFromDb = dbSkills.filter((s) => s.category === 'Soft Skill').map((s) => s.name);
      const techMerged = Array.from(
        new Set([...(latestAnalysis?.technical_skills || []), ...techFromDb].filter(Boolean))
      );
      const softMerged = Array.from(
        new Set([...(latestAnalysis?.soft_skills || []), ...softFromDb].filter(Boolean))
      );

      const eduFromResume = (latestAnalysis?.education || []).map((e) => ({
        degree: e.degree || '',
        institution: e.institution || '',
        graduation_year: e.graduation_year || e.year || '',
        gpa: e.gpa || '',
      }));

      const fallbackProfileEdu =
        profile?.university || profile?.major || profile?.graduation_year
          ? [
              {
                degree: profile.major || '',
                institution: profile.university || '',
                graduation_year: profile.graduation_year ? String(profile.graduation_year) : '',
                gpa: '',
              },
            ]
          : [{ ...EMPTY_EDUCATION }];

      const projFromResume = (latestAnalysis?.projects || []).map((p) => ({
        title: p.title || '',
        technologies: Array.isArray(p.technologies)
          ? p.technologies.join(', ')
          : p.tech || '',
        description: p.description || '',
      }));

      const expFromResume = (latestAnalysis?.experience || []).map((ex) => ({
        role: ex.role || '',
        company: ex.company || '',
        duration: ex.duration || ex.period || '',
        summary:
          ex.summary ||
          (Array.isArray(ex.responsibilities) ? ex.responsibilities.join(' ') : ''),
      }));

      setForm((prev) => ({
        ...prev,
        full_name: profile?.full_name || prev.full_name,
        email: profile?.email || prev.email,
        phone: latestAnalysis?.phone || prev.phone,
        github_url: profile?.github_url || prev.github_url,
        summary: latestAnalysis?.summary || profile?.bio || prev.summary,
        technical_skills_text: techMerged.join(', ') || prev.technical_skills_text,
        soft_skills_text: softMerged.join(', ') || prev.soft_skills_text,
        education: eduFromResume.length > 0 ? eduFromResume : fallbackProfileEdu,
        projects: projFromResume.length > 0 ? projFromResume : prev.projects,
        experience: expFromResume.length > 0 ? expFromResume : prev.experience,
      }));

      if (!silent) {
        setNotice('Synced your profile, verified skills, and latest resume data.');
        setTimeout(() => setNotice(''), 3000);
      }
    } catch {
      if (!silent) setError('Could not import profile data right now.');
    } finally {
      if (!silent) setImporting(false);
    }
  };

  const parseCsv = (str) =>
    (str || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleArrayChange = (field, idx, key, value) => {
    setForm((prev) => {
      const next = [...prev[field]];
      next[idx] = { ...next[idx], [key]: value };
      return { ...prev, [field]: next };
    });
  };

  const addArrayItem = (field, template) => {
    setForm((prev) => ({ ...prev, [field]: [...prev[field], { ...template }] }));
  };

  const removeArrayItem = (field, idx) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== idx),
    }));
  };

  const handleEnhance = async (section, content, titleOrContext, onApply, keyId) => {
    if (!content || content.trim().length < 5) {
      setError('Please enter at least 5 characters before enhancing with AI.');
      return;
    }
    setError('');
    setEnhancingKey(keyId);
    try {
      const res = await api.post(
        '/resume/builder/enhance',
        {
          section,
          content: content.trim(),
          role_target: form.target_role || null,
          title_or_context: titleOrContext || null,
        },
        { timeout: 60000 }
      );
      if (res.data?.enhanced_text) {
        onApply(res.data.enhanced_text);
        setNotice('Enhanced with Gemini AI (ATS-friendly wording applied).');
        setTimeout(() => setNotice(''), 2800);
      }
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          'Unable to enhance with Gemini AI right now. Verify AI_API_KEY configuration.'
      );
    } finally {
      setEnhancingKey(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!form.full_name.trim() || form.full_name.trim().length < 2) {
      setError('Please enter your Full Name before exporting your ATS PDF.');
      return;
    }
    setError('');
    setExporting(true);
    try {
      const payload = {
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        location: form.location.trim(),
        github_url: form.github_url.trim(),
        linkedin_url: form.linkedin_url.trim(),
        target_role: form.target_role.trim(),
        summary: form.summary.trim(),
        technical_skills: parseCsv(form.technical_skills_text),
        soft_skills: parseCsv(form.soft_skills_text),
        education: form.education,
        projects: form.projects,
        experience: form.experience,
        certifications: form.certifications_text
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const res = await api.post('/resume/builder/export-pdf', payload, {
        responseType: 'blob',
        timeout: 30000,
      });

      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName =
        form.full_name.trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || 'CareerX_Resume';
      link.href = url;
      link.setAttribute('download', `${safeName}_ATS_Resume.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to generate PDF. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const techList = parseCsv(form.technical_skills_text);
  const softList = parseCsv(form.soft_skills_text);
  const certList = form.certifications_text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const activeTpl = TEMPLATE_OPTIONS.find((t) => t.id === selectedTemplate) || TEMPLATE_OPTIONS[0];
  const sectionChecklist = [
    { label: 'Personal Info', done: Boolean(form.full_name.trim() && form.email.trim()) },
    { label: 'Education', done: form.education.some((e) => e.degree || e.institution) },
    { label: 'Skills', done: techList.length > 0 || softList.length > 0 },
    { label: 'Projects', done: form.projects.some((p) => p.title || p.description) },
    { label: 'Experience', done: form.experience.some((e) => e.role || e.company) },
    { label: 'Certifications', done: certList.length > 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Purple Hero Banner */}
      <div className="bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#7C3AED] rounded-2xl p-6 sm:p-7 text-white shadow-xl shadow-violet-900/15 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <FileText className="w-7 h-7 text-violet-100" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Create Your Professional Resume
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Build an ATS-friendly resume with Gemini AI enhancement, template previews, and instant PDF download.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="glass"
              size="sm"
              loading={importing}
              onClick={() => importFromProfileAndResume(false)}
              icon={RefreshCw}
            >
              Sync My Data
            </Button>
            <Button
              type="button"
              variant="glass"
              size="sm"
              loading={exporting}
              onClick={handleDownloadPdf}
              icon={Download}
              className="bg-white text-violet-700 hover:bg-violet-50 border-white"
            >
              Download PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Checklist & Template Selector Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Add Your Details
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {sectionChecklist.map((sec) => (
              <div
                key={sec.label}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${
                  sec.done
                    ? 'bg-violet-50 border-violet-200 text-violet-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${sec.done ? 'text-violet-600' : 'text-slate-300'}`} />
                <span className="truncate">{sec.label}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Choose Template
            </p>
            <span className="text-[11px] font-semibold text-violet-600">ATS-Friendly Layouts</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {TEMPLATE_OPTIONS.map((tpl) => {
              const active = tpl.id === selectedTemplate;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl.id)}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    active
                      ? 'border-violet-600 bg-violet-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-violet-300'
                  }`}
                >
                  <div className="space-y-1.5 mb-2">
                    <div className={`h-2 w-10 rounded-full ${tpl.previewBar}`} />
                    <div className="h-1.5 w-full rounded bg-slate-200" />
                    <div className="h-1.5 w-4/5 rounded bg-slate-200" />
                  </div>
                  <p className="text-xs font-bold text-slate-900">{tpl.name}</p>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Mobile Edit / Preview Switcher */}
      <div className="flex lg:hidden rounded-xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
            mobileTab === 'edit' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" /> Edit Sections
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
            mobileTab === 'preview' ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-600'
          }`}
        >
          <Eye className="w-3.5 h-3.5" /> Live ATS Preview
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Form Editor */}
        <div className={`lg:col-span-6 space-y-5 ${mobileTab === 'preview' ? 'hidden lg:block' : ''}`}>
          {/* Contact & Target Role */}
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              1. Contact &amp; Target Role
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Full Name *"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <input
                type="text"
                placeholder="Target Role (e.g. Full Stack Developer)"
                value={form.target_role}
                onChange={(e) => setForm({ ...form, target_role: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <input
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <input
                type="text"
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <input
                type="text"
                placeholder="City / Location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <input
                type="text"
                placeholder="GitHub URL"
                value={form.github_url}
                onChange={(e) => setForm({ ...form, github_url: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          </Card>

          {/* Professional Summary */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                2. Professional Summary
              </h3>
              <Button
                type="button"
                variant="subtle"
                size="sm"
                loading={enhancingKey === 'summary'}
                onClick={() =>
                  handleEnhance(
                    'summary',
                    form.summary,
                    form.target_role,
                    (text) => setForm((prev) => ({ ...prev, summary: text })),
                    'summary'
                  )
                }
                icon={Sparkles}
              >
                Enhance with AI
              </Button>
            </div>
            <textarea
              rows={3}
              placeholder="Write a concise 2-3 sentence summary of your degree, core skills, and career focus..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </Card>

          {/* Education */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                3. Education
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addArrayItem('education', EMPTY_EDUCATION)}
                icon={Plus}
              >
                Add
              </Button>
            </div>
            {form.education.map((edu, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Degree (e.g. B.Tech AI & Data Science)"
                    value={edu.degree}
                    onChange={(e) => handleArrayChange('education', idx, 'degree', e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <CollegeAutocomplete
                    name={`edu_inst_${idx}`}
                    value={edu.institution}
                    onChange={(e) => handleArrayChange('education', idx, 'institution', e.target.value)}
                    placeholder="Verified College / University"
                    className="py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Graduation Year (e.g. 2026)"
                    value={edu.graduation_year}
                    onChange={(e) => handleArrayChange('education', idx, 'graduation_year', e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="CGPA / GPA (e.g. 8.7/10)"
                      value={edu.gpa}
                      onChange={(e) => handleArrayChange('education', idx, 'gpa', e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    {form.education.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeArrayItem('education', idx)}
                        className="p-2 text-slate-400 hover:text-rose-600"
                        title="Remove education"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </Card>

          {/* Skills */}
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              4. Technical &amp; Soft Skills
            </h3>
            <input
              type="text"
              placeholder="Technical Skills (comma-separated: Python, FastAPI, React, PostgreSQL, Git)"
              value={form.technical_skills_text}
              onChange={(e) => setForm({ ...form, technical_skills_text: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <input
              type="text"
              placeholder="Soft Skills (comma-separated: Problem Solving, Communication, Teamwork)"
              value={form.soft_skills_text}
              onChange={(e) => setForm({ ...form, soft_skills_text: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </Card>

          {/* Projects */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                5. Projects
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addArrayItem('projects', EMPTY_PROJECT)}
                icon={Plus}
              >
                Add
              </Button>
            </div>
            {form.projects.map((proj, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Project Title"
                    value={proj.title}
                    onChange={(e) => handleArrayChange('projects', idx, 'title', e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Technologies Used"
                    value={proj.technologies}
                    onChange={(e) => handleArrayChange('projects', idx, 'technologies', e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  {form.projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeArrayItem('projects', idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  placeholder="Describe what you built and its impact..."
                  value={proj.description}
                  onChange={(e) => handleArrayChange('projects', idx, 'description', e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="subtle"
                    size="sm"
                    loading={enhancingKey === `proj-${idx}`}
                    onClick={() =>
                      handleEnhance(
                        'project',
                        proj.description,
                        proj.title,
                        (text) => handleArrayChange('projects', idx, 'description', text),
                        `proj-${idx}`
                      )
                    }
                    icon={Sparkles}
                  >
                    Enhance Project Bullet
                  </Button>
                </div>
              </div>
            ))}
          </Card>

          {/* Experience */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                6. Experience / Internships
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addArrayItem('experience', EMPTY_EXPERIENCE)}
                icon={Plus}
              >
                Add
              </Button>
            </div>
            {form.experience.map((exp, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Role / Title"
                    value={exp.role}
                    onChange={(e) => handleArrayChange('experience', idx, 'role', e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Company / Organization"
                    value={exp.company}
                    onChange={(e) => handleArrayChange('experience', idx, 'company', e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Duration"
                      value={exp.duration}
                      onChange={(e) => handleArrayChange('experience', idx, 'duration', e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    {form.experience.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeArrayItem('experience', idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Key responsibilities & outcomes..."
                  value={exp.summary}
                  onChange={(e) => handleArrayChange('experience', idx, 'summary', e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="subtle"
                    size="sm"
                    loading={enhancingKey === `exp-${idx}`}
                    onClick={() =>
                      handleEnhance(
                        'experience',
                        exp.summary,
                        `${exp.role} at ${exp.company}`,
                        (text) => handleArrayChange('experience', idx, 'summary', text),
                        `exp-${idx}`
                      )
                    }
                    icon={Sparkles}
                  >
                    Enhance Experience
                  </Button>
                </div>
              </div>
            ))}
          </Card>

          {/* Certifications */}
          <Card className="p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              7. Certifications (One per line)
            </h3>
            <textarea
              rows={2}
              placeholder="e.g. AWS Certified Cloud Practitioner"
              value={form.certifications_text}
              onChange={(e) => setForm({ ...form, certifications_text: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </Card>
        </div>

        {/* Right: Live ATS Resume Preview */}
        <div className={`lg:col-span-6 lg:sticky lg:top-24 ${mobileTab === 'edit' ? 'hidden lg:block' : ''}`}>
          <Card className="p-6 sm:p-8 bg-white border-slate-300 shadow-lg font-sans text-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Live ATS Single-Column Preview
              </span>
              <span className="text-[11px] text-slate-400">ATS-Readable Layout</span>
            </div>

            {/* Header */}
            <div className={`border-b-2 ${activeTpl.accentBorder} pb-3`}>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-950">
                {form.full_name || 'Your Full Name'}
              </h1>
              {form.target_role && (
                <p className={`text-xs font-semibold mt-0.5 ${activeTpl.accentText}`}>{form.target_role}</p>
              )}
              <p className="text-[11px] text-slate-600 mt-1 break-words">
                {[form.email, form.phone, form.location, form.github_url, form.linkedin_url]
                  .filter(Boolean)
                  .join(' | ') || 'email@university.edu | github.com/username'}
              </p>
            </div>

            {/* Summary */}
            {form.summary.trim() && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-1.5">
                  Professional Summary
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {form.summary}
                </p>
              </div>
            )}

            {/* Education */}
            {form.education.some((e) => e.degree || e.institution) && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-1.5">
                  Education
                </h4>
                <div className="space-y-1.5">
                  {form.education
                    .filter((e) => e.degree || e.institution)
                    .map((edu, i) => (
                      <div key={i} className="text-xs">
                        <div className="font-bold text-slate-900">
                          {[edu.degree, edu.institution].filter(Boolean).join(' — ')}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {[edu.graduation_year, edu.gpa ? `GPA: ${edu.gpa}` : '']
                            .filter(Boolean)
                            .join(' | ')}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Skills */}
            {(techList.length > 0 || softList.length > 0) && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-1.5">
                  Skills
                </h4>
                {techList.length > 0 && (
                  <p className="text-xs text-slate-700">
                    <strong>Technical:</strong> {techList.join(', ')}
                  </p>
                )}
                {softList.length > 0 && (
                  <p className="text-xs text-slate-700 mt-1">
                    <strong>Soft Skills:</strong> {softList.join(', ')}
                  </p>
                )}
              </div>
            )}

            {/* Projects */}
            {form.projects.some((p) => p.title || p.description) && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-1.5">
                  Projects
                </h4>
                <div className="space-y-2">
                  {form.projects
                    .filter((p) => p.title || p.description)
                    .map((proj, i) => (
                      <div key={i} className="text-xs">
                        <div className="font-bold text-slate-900">
                          {proj.title || 'Project'}
                          {proj.technologies ? ` (${proj.technologies})` : ''}
                        </div>
                        {proj.description && (
                          <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed">
                            • {proj.description}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Experience */}
            {form.experience.some((e) => e.role || e.company) && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-1.5">
                  Experience
                </h4>
                <div className="space-y-2">
                  {form.experience
                    .filter((e) => e.role || e.company)
                    .map((exp, i) => (
                      <div key={i} className="text-xs">
                        <div className="font-bold text-slate-900">
                          {[exp.role, exp.company].filter(Boolean).join(' — ')}
                          {exp.duration ? ` (${exp.duration})` : ''}
                        </div>
                        {exp.summary && (
                          <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed">
                            • {exp.summary}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Certifications */}
            {certList.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-1.5">
                  Certifications
                </h4>
                <ul className="space-y-1 text-[11px] text-slate-700">
                  {certList.map((c, i) => (
                    <li key={i}>• {c}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ResumeBuilderPage;
