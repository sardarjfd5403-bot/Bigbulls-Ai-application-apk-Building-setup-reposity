import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { bigbullsBackend } from '../lib/bigbullsBackend';

const COUNTRIES = [
  'Afghanistan','Albania','Algeria','Andorra','Angola','Antigua and Barbuda','Argentina','Armenia','Australia','Austria','Azerbaijan',
  'Bahamas','Bahrain','Bangladesh','Barbados','Belarus','Belgium','Belize','Benin','Bhutan','Bolivia','Bosnia and Herzegovina','Botswana','Brazil','Brunei','Bulgaria','Burkina Faso','Burundi',
  'Cabo Verde','Cambodia','Cameroon','Canada','Central African Republic','Chad','Chile','China','Colombia','Comoros','Congo','Costa Rica','Côte d’Ivoire','Croatia','Cuba','Cyprus','Czechia',
  'Democratic Republic of the Congo','Denmark','Djibouti','Dominica','Dominican Republic',
  'Ecuador','Egypt','El Salvador','Equatorial Guinea','Eritrea','Estonia','Eswatini','Ethiopia',
  'Fiji','Finland','France',
  'Gabon','Gambia','Georgia','Germany','Ghana','Greece','Grenada','Guatemala','Guinea','Guinea-Bissau','Guyana',
  'Haiti','Honduras','Hungary',
  'Iceland','India','Indonesia','Iran','Iraq','Ireland','Italy',
  'Jamaica','Japan','Jordan',
  'Kazakhstan','Kenya','Kiribati','Kuwait','Kyrgyzstan',
  'Laos','Latvia','Lebanon','Lesotho','Liberia','Libya','Liechtenstein','Lithuania','Luxembourg',
  'Madagascar','Malawi','Malaysia','Maldives','Mali','Malta','Marshall Islands','Mauritania','Mauritius','Mexico','Micronesia','Moldova','Monaco','Mongolia','Montenegro','Morocco','Mozambique','Myanmar',
  'Namibia','Nauru','Nepal','Netherlands','New Zealand','Nicaragua','Niger','Nigeria','North Korea','North Macedonia','Norway',
  'Oman',
  'Pakistan','Palau','Palestine','Panama','Papua New Guinea','Paraguay','Peru','Philippines','Poland','Portugal',
  'Qatar',
  'Romania','Russia','Rwanda',
  'Saint Kitts and Nevis','Saint Lucia','Saint Vincent and the Grenadines','Samoa','San Marino','Sao Tome and Principe','Saudi Arabia','Senegal','Serbia','Seychelles','Sierra Leone','Singapore','Slovakia','Slovenia','Solomon Islands','Somalia','South Africa','South Korea','South Sudan','Spain','Sri Lanka','Sudan','Suriname','Sweden','Switzerland','Syria',
  'Taiwan','Tajikistan','Tanzania','Thailand','Timor-Leste','Togo','Tonga','Trinidad and Tobago','Tunisia','Türkiye','Turkmenistan','Tuvalu',
  'Uganda','Ukraine','United Arab Emirates','United Kingdom','United States','Uruguay','Uzbekistan',
  'Vanuatu','Vatican City','Venezuela','Vietnam',
  'Yemen',
  'Zambia','Zimbabwe',
  'Åland Islands','American Samoa','Anguilla','Aruba','Bermuda','Bonaire, Sint Eustatius and Saba','British Indian Ocean Territory','British Virgin Islands','Cayman Islands','Christmas Island','Cocos (Keeling) Islands','Cook Islands','Curaçao','Faroe Islands','French Guiana','French Polynesia','French Southern Territories','Gibraltar','Greenland','Guadeloupe','Guam','Guernsey','Hong Kong','Isle of Man','Jersey','Macao','Martinique','Mayotte','Montserrat','New Caledonia','Niue','Norfolk Island','Northern Mariana Islands','Puerto Rico','Réunion','Saint Barthélemy','Saint Helena','Saint Martin','Saint Pierre and Miquelon','Sint Maarten','South Georgia and the South Sandwich Islands','Svalbard and Jan Mayen','Tokelau','Turks and Caicos Islands','U.S. Virgin Islands','Wallis and Futuna','Western Sahara'
].sort((a, b) => a.localeCompare(b));

export default function Verification() {
  const [record, setRecord] = useState<any>(null);
  const [legalName, setLegalName] = useState('');
  const [dob, setDob] = useState('');
  const [country, setCountry] = useState('Pakistan');
  const [address, setAddress] = useState('');
  const [docType, setDocType] = useState('CNIC');
  const [docNumber, setDocNumber] = useState('');
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = () => bigbullsBackend.kyc().then(setRecord).catch(e => toast.error(e.message || 'Unable to load KYC status'));
  useEffect(() => { reload(); }, []);

  const submit = async () => {
    if (!legalName.trim() || !dob || !COUNTRIES.includes(country) || !address.trim() || !docNumber.trim() || !front || !back) {
      toast.error('Complete all identity details, select a valid country and upload both document sides.');
      return;
    }
    setBusy(true);
    try {
      const [frontPath, backPath] = await Promise.all([
        bigbullsBackend.uploadKycDocument(front, 'front'),
        bigbullsBackend.uploadKycDocument(back, 'back')
      ]);
      await bigbullsBackend.submitKyc({
        legal_name: legalName.trim(),
        date_of_birth: dob,
        country,
        residential_address: address.trim(),
        document_type: docType,
        document_number: docNumber.trim(),
        document_front_path: frontPath,
        document_back_path: backPath
      });
      toast.success('KYC submitted to BIGBULLS back office for review.');
      await reload();
    } catch (e: any) {
      toast.error(e?.message || 'KYC submission failed');
    } finally {
      setBusy(false);
    }
  };

  const status = record?.status || 'not submitted';
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 pb-8">
      <header className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/70 p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-black text-white">B</div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">BIGBULLS GLOBAL MARKET</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Identity verification</h1>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600">Verify your identity to help keep your account secure. Enter your legal details exactly as they appear on your identity document.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
          <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-blue-100">Secure document submission</span>
          <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-blue-100">KYC reviewed by BIGBULLS Global Market Verification Department</span>
        </div>
      </header>

      <Card className="overflow-hidden rounded-2xl border border-slate-200 p-0 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-bold text-slate-900">Verification details</h2>
            <p className="mt-1 text-xs text-slate-500">Complete each section before submitting.</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold capitalize text-blue-700 ring-1 ring-blue-100">{status.replace('_', ' ')}</span>
        </div>
        <div className="space-y-5 p-5 sm:p-6">
          {record?.admin_note && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">Admin note: {record.admin_note}</p>}
          {record?.rejection_reasons?.length > 0 && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{record.rejection_reasons.join(', ')}</p>}
          {record?.status === 'pending' ? (
            <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">Your documents are pending review. Your status will update from the BIGBULLS back office.</p>
          ) : record?.status === 'approved' ? (
            <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Your identity verification is approved.</p>
          ) : (
            <>
              <section className="space-y-3">
                <div><h3 className="text-sm font-bold text-slate-900">Personal information</h3><p className="text-xs text-slate-500">Use your full legal name and date of birth.</p></div>
                <label className="block text-sm font-semibold text-slate-700">Full legal name<Input className="mt-1.5 h-11 rounded-xl" autoComplete="name" value={legalName} onChange={e => setLegalName(e.target.value)} placeholder="Enter your full legal name" /></label>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-700">Date of birth<Input className="mt-1.5 h-11 rounded-xl" type="date" value={dob} onChange={e => setDob(e.target.value)} /></label>
                  <label className="block text-sm font-semibold text-slate-700">Country / Region
                    <Input className="mt-1.5 h-11 rounded-xl" list="bigbulls-kyc-country-options" value={country} onChange={e => setCountry(e.target.value)} placeholder="Search or select a country" autoComplete="country-name" />
                    <datalist id="bigbulls-kyc-country-options">{COUNTRIES.map(name => <option key={name} value={name} />)}</datalist>
                    <span className="mt-1 block text-xs font-normal text-slate-500">Start typing to search the country list. Israel is not available.</span>
                  </label>
                </div>
              </section>

              <div className="h-px bg-slate-100" />
              <section className="space-y-3">
                <div><h3 className="text-sm font-bold text-slate-900">Residential address</h3><p className="text-xs text-slate-500">Enter your current residential address.</p></div>
                <label className="block text-sm font-semibold text-slate-700">Full residential address<Input className="mt-1.5 h-11 rounded-xl" autoComplete="street-address" value={address} onChange={e => setAddress(e.target.value)} placeholder="Street, city, state / province" /></label>
              </section>

              <div className="h-px bg-slate-100" />
              <section className="space-y-3">
                <div><h3 className="text-sm font-bold text-slate-900">Identity document</h3><p className="text-xs text-slate-500">Provide the document details and upload clear images of both sides.</p></div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-700">Document type<Select value={docType} onValueChange={setDocType}><SelectTrigger className="mt-1.5 h-11 rounded-xl"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CNIC">CNIC</SelectItem><SelectItem value="Passport">Passport</SelectItem><SelectItem value="Driving License">Driving License</SelectItem></SelectContent></Select></label>
                  <label className="block text-sm font-semibold text-slate-700">Document number<Input className="mt-1.5 h-11 rounded-xl" value={docNumber} onChange={e => setDocNumber(e.target.value)} placeholder="Enter document number" /></label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-700">Document front<Input className="mt-1.5 min-h-11 rounded-xl py-2" type="file" accept="image/*,.pdf" onChange={e => setFront(e.target.files?.[0] || null)} /><span className="mt-1 block text-xs font-normal text-slate-500">Accepted: image or PDF · 100 KB–20 MB</span></label>
                  <label className="block text-sm font-semibold text-slate-700">Document back<Input className="mt-1.5 min-h-11 rounded-xl py-2" type="file" accept="image/*,.pdf" onChange={e => setBack(e.target.files?.[0] || null)} /><span className="mt-1 block text-xs font-normal text-slate-500">Accepted: image or PDF · 100 KB–20 MB</span></label>
                </div>
              </section>
              <div className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">Your information and documents are submitted through the existing BIGBULLS verification process and reviewed by the back office. Submission does not mean automatic approval.</div>
              <Button className="h-12 w-full rounded-xl bg-blue-600 text-sm font-bold hover:bg-blue-700" disabled={busy} onClick={submit}>{busy ? 'Uploading and submitting…' : 'Submit KYC for review'}</Button>
            </>
          )}
        </div>
      </Card>
    </main>
  );
}
