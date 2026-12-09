/** โครงสร้างฐานข้อมูล: ชื่อชีต -> คอลัมน์ */
var MAIN_SHEETS = {
  Applicants: ['ApplicantID','ApplicationDate','PositionID','PositionName','FirstName','LastName','Phone','Email','ExpectedSalary','AvailableDate','ApplicationStatus','ResumeURL','PhotoURL','PDFURL','CreatedAt','UpdatedAt','Source','Department','FolderID','RequestID'],
  PersonalInformation: ['ApplicantID','Prefix','FirstName','LastName','PrefixEN','FirstNameEN','LastNameEN','Nickname','Age','BirthDate','AddrNo','Moo','Village','Soi','Road','Subdistrict','District','Province','Postcode','Mobile','HomePhone','Email','Facebook','LineID','Military','MilitaryReason'],
  EmergencyContacts: ['ApplicantID','Name','Occupation','Relation','Phone'],
  Education: ['ApplicantID','EducationLevel','Institution','Degree','Major','GraduationYear','GPA'],
  Training: ['ApplicantID','CourseName','Institution','Certificate','Duration','Year'],
  WorkExperience: ['ApplicantID','CompanyName','BusinessType','Phone','DistrictProvince','Position','Responsibilities','Salary','StartDate','EndDate','ResignationReason','Benefits'],
  Skills: ['ApplicantID','LanguageSkills','ComputerSkills','DrivingSkills','OtherSkills'],
  Family: ['ApplicantID','FamilyInformation'],
  Additional: ['ApplicantID','AdditionalInformation'],
  JobPositions: ['PositionID','PositionNameTH','PositionNameEN','Department','JobDescription','Qualifications','Vacancies','OpenDate','CloseDate','Status','Location','SalaryRange','ShowSalary','CreatedAt','UpdatedAt','Company'],
  Interview: ['ApplicantID','InterviewType','Interviewer','InterviewDate','InterviewComments','CompetencyAssessment','Result','UpdatedBy','UpdatedAt'],
  Probation: ['ApplicantID','Data','UpdatedBy','UpdatedAt'],
  Consents: ['ApplicantID','ConsentVersion','Application','SensitiveData','ThirdParty','Declaration','ConsentedAt'],
  StatusHistory: ['ApplicantID','Status','Note','User','Timestamp'],
  Users: ['Username','DisplayName','Role','Salt','PasswordHash','Active','MustChange'],
  SystemLogs: ['LogID','User','Action','RecordID','Timestamp'],
  PrivacyNotices: ['Version','Status','EffectiveDate','TitleTH','BodyTH','TitleEN','BodyEN','CreatedBy','CreatedAt','UpdatedAt'],
  PrivacyAcks: ['ApplicantID','NoticeVersion','AckAt','Channel'],
  ConsentLedger: ['RecordID','ApplicantID','ConsentType','Action','NoticeVersion','Channel','At','By'],
  PdpaSettings: ['Key','Value','UpdatedBy','UpdatedAt']
};
/** ข้อมูลอ่อนไหว: แยกเป็นอีกไฟล์ */
var SENSITIVE_SHEETS = { SensitiveData: ['ApplicantID','Identity','Health','LegalHistory'] };
var STATUSES = ['New Application','Under Review','Shortlisted','Interview Scheduled','Interviewed','Passed','Rejected','Hired'];
var CONSENT_VERSION = '2026-12-v1';
