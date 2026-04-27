# لوحة التحكم التشغيلية - نظام إدارة العملاء

## 1. وصف المشروع
نظام تشغيل داخلي متكامل لإدارة دورة حياة العميل كاملاً، من لحظة الدخول عبر صفحة الهبوط إلى الأرشفة، مع ربط واتساب في كل مرحلة. يستهدف الشركات المالية التي تقدم خدمات تمويل وقروض.

## 2. هيكل الصفحات
- `/` - صفحة الهبوط (Landing Page) — للعملاء
- `/website` - الموقع الإلكتروني — للعملاء
- `/login` - تسجيل الدخول — للموظفين
- `/dashboard` - لوحة التحكم الرئيسية — للموظفين
- `/dashboard/clients` - قائمة العملاء
- `/dashboard/clients/:id` - ملف العميل التفصيلي
- `/dashboard/advanced-search` - البحث المتقدم
- `/dashboard/archive` - الأرشيف
- `/dashboard/reports` - التقارير
- `/dashboard/settings` - الإعدادات
- `/dashboard/settings/permissions` - الأدوار والصلاحيات
- `/dashboard/assignments` - توزيع العملاء
- `/dashboard/auditor-review` - مراجعة المدقق
- `/dashboard/manager` - لوحة المدير
- `/dashboard/special-status` - الحالات الخاصة
- `/dashboard/notifications` - سجل التنبيهات
- `/dashboard/activity-log` - سجل الأنشطة
- `/dashboard/landing-preview` - معاينة صفحة الهبوط

## 3. الميزات الأساسية
- [x] صفحة الهبوط مع نموذج تسجيل
- [x] لوحة التحكم الرئيسية مع إحصائيات **(مربوطة بـ Supabase)**
- [x] قائمة العملاء مع فلترة وبحث **(مربوطة بـ Supabase)**
- [x] ملف العميل التفصيلي (بيانات + مرفقات + مالية + سجل) **(مربوطة بـ Supabase)**
- [x] مسار العمل المتسلسل (8 مراحل) **(مربوطة بـ Supabase)**
- [x] زر واتساب المباشر في كل ملف
- [x] إدارة الأدوار (موظف / مشرف / مدقق / مدير) **(مربوطة بـ Supabase)**
- [x] الإدارة المالية (اتفاق / مصروفات / مدفوعات / ربح) **(مربوطة بـ Supabase)**
- [x] التنبيهات الداخلية **(مربوطة بـ Supabase)**
- [x] التقارير التشغيلية والمالية **(مربوطة بـ Supabase)**
- [x] إدارة محتوى صفحة الهبوط
- [x] Dark Mode كامل
- [x] الإشعارات الفورية (صوت + toast)
- [x] البحث العام (Ctrl+K)
- [x] ربط Supabase (قاعدة بيانات + Auth + Realtime)
- [x] **حماية الصفحات حسب الدور (Route Guards)**
- [x] **إخفاء الأزرار الحساسة في ملف العميل حسب الدور**
- [x] **إنشاء المستخدمين التجريبيين عبر Edge Function**
- [x] **تكامل CRM (Salesforce, HubSpot, Zoho, Webhook)**
- [x] **تكامل Call Center (Twilio, Unifonic, Taqnyat, 3CX, Avaya, Genesys, SIP)**
- [x] **تكامل SMS (Twilio, Unifonic, Taqnyat)**
- [x] **سجل المكالمات في ملف العميل**
- [x] **إرسال بيانات العميل تلقائياً للـ CRM**
- [x] **إنشاء عميل جديد تلقائياً عند ورود مكالمة**
- [x] **تسجيل المكالمات في سجل نشاط العميل**
- [x] **إدارة المستخدمين من Supabase (إضافة/تعديل/حذف/تفعيل)**
- [x] **حفظ الصلاحيات في Supabase (permissions_config)**
- [x] **إحصائيات لوحة التحكم من Supabase**
- [x] **التقارير التشغيلية والمالية من Supabase**

## 4. نموذج البيانات (Supabase)

### جدول: profiles
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | uuid | المفتاح الأساسي (يرتبط بـ auth.users) |
| name | text | الاسم |
| email | text | البريد الإلكتروني |
| phone | text | رقم الجوال |
| role | text | الدور (employee/supervisor/auditor/manager) |
| status | text | الحالة (active/inactive/suspended) |
| initials | text | الحروف الأولى |
| assigned_count | integer | عدد الملفات المسندة |
| joined_at | timestamptz | تاريخ الانضمام |
| last_active | timestamptz | آخر نشاط |

### جدول: clients
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | text | رقم الملف (CLT-xxx) |
| full_name | text | الاسم الكامل |
| phone | text | رقم الجوال |
| city | text | المدينة |
| employer_type | text | نوع جهة العمل |
| employer_name | text | اسم جهة العمل |
| service_type | text | نوع الخدمة |
| salary_transfer | boolean | تحويل الراتب |
| salary_bank | text | اسم البنك |
| stage | text | المرحلة الحالية |
| assigned_to | text | الموظف المسؤول |
| special_status | text | الحالة الخاصة |
| review_status | text | حالة المراجعة |
| credit_report | jsonb | التقرير الائتماني |
| financial | jsonb | البيانات المالية |
| attachments | jsonb | المرفقات |
| action_logs | jsonb | سجل الأنشطة |
| created_at | timestamptz | تاريخ الإنشاء |

### جدول: notifications
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | text | المفتاح الأساسي |
| type | text | نوع الإشعار |
| message | text | الرسالة |
| target_role | text | الدور المستهدف |
| read | boolean | مقروء أم لا |
| priority | text | الأولوية |
| created_at | timestamptz | تاريخ الإنشاء |

### جدول: static_data
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | text | المفتاح الأساسي |
| category_key | text | مفتاح الفئة |
| category_title | text | عنوان الفئة |
| items | jsonb | العناصر |

### جدول: integration_configs
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | uuid | المفتاح الأساسي |
| integration_type | text | النوع (crm/call_center/webhook/sms) |
| name | text | اسم التكامل |
| provider | text | المزود |
| is_active | boolean | مفعّل أم لا |
| config | jsonb | الإعدادات (API keys, URLs) |
| created_at | timestamptz | تاريخ الإنشاء |
| updated_at | timestamptz | تاريخ التحديث |

### جدول: call_logs
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | uuid | المفتاح الأساسي |
| client_id | text | رقم العميل |
| phone | text | رقم الهاتف |
| direction | text | الاتجاه (inbound/outbound) |
| status | text | الحالة |
| duration_seconds | integer | المدة بالثواني |
| recording_url | text | رابط التسجيل |
| notes | text | ملاحظات |
| agent_id | uuid | الموظف |
| call_center_provider | text | مزود الكول سنتر |
| external_call_id | text | معرف المكالمة الخارجي |
| started_at | timestamptz | وقت البدء |
| ended_at | timestamptz | وقت الانتهاء |

### جدول: client_webhook_events
| الحقل | النوع | الوصف |
|-------|-------|-------|
| id | uuid | المفتاح الأساسي |
| client_id | text | رقم العميل |
| event_type | text | نوع الحدث |
| provider | text | المزود |
| payload | jsonb | البيانات المرسلة |
| response_status | integer | حالة الرد |
| response_body | text | نص الرد |
| status | text | الحالة (pending/sent/failed/retrying) |
| created_at | timestamptz | تاريخ الإنشاء |
| sent_at | timestamptz | تاريخ الإرسال |

## 5. التكاملات الخارجية
- **Supabase**: متصل — قاعدة البيانات، المصادقة، التخزين، Realtime
- **WhatsApp**: رابط wa.me مباشر في كل ملف عميل
- **CRM**: Salesforce, HubSpot, Zoho CRM, Generic Webhook
- **Call Center**: Twilio, Unifonic, Taqnyat, 3CX, Avaya, Genesys Cloud, Generic SIP/WebRTC
- **SMS**: Twilio, Unifonic, Taqnyat
- **Shopify**: غير مطلوب
- **Stripe**: غير مطلوب

## 6. Edge Functions
- `seed-users` — إنشاء المستخدمين التجريبيين
- `send-manager-email` — إرسال إشعار بريدي للمدير
- `crm-webhook` — إرسال بيانات العميل لأنظمة CRM
- `call-center` — إدارة المكالمات والرسائل النصية

## 7. خطة التطوير

### المرحلة 1: صفحة الهبوط + الواجهة الأساسية
- الهدف: بناء صفحة الهبوط الكاملة مع كل الأقسام
- المخرجات: صفحة هبوط جاهزة للعرض

### المرحلة 2: لوحة التحكم الرئيسية
- الهدف: لوحة تحكم مع إحصائيات وقائمة عملاء
- المخرجات: واجهة لوحة التحكم مع بيانات تجريبية

### المرحلة 3: ملف العميل التفصيلي
- الهدف: صفحة ملف العميل مع كل التبويبات
- المخرجات: عرض كامل لبيانات العميل ومراحله

### المرحلة 4: ربط Supabase
- الهدف: تخزين حقيقي للبيانات
- المخرجات: نظام حي بقاعدة بيانات حقيقية

### المرحلة 5: حماية الصلاحيات
- الهدف: تأمين الصفحات والإجراءات حسب دور المستخدم
- المخرجات: Route Guards + إخفاء الأزرار + فلترة القائمة

### المرحلة 6: التكاملات الخارجية
- الهدف: ربط النظام مع CRM وCall Center وSMS
- المخرجات:
  - Edge Functions: `crm-webhook` و `call-center`
  - جداول: `integration_configs`, `call_logs`, `client_webhook_events`
  - واجهة إدارة التكاملات في الإعدادات
  - تبويب سجل المكالمات في ملف العميل
  - إرسال بيانات العميل تلقائياً للـ CRM
  - استقبال مكالمات الكول سنتر وربطها بملف العميل

### المرحلة 7: التحسينات المستقبلية
- [x] إضافة صفحة "من نحن" منفصلة (/about)
- [ ] إضافة صفحة "الشروط والأحكام"
- [ ] تحسين الأداء (code splitting)
- [ ] إضافة تكامل WhatsApp API (غير wa.me)