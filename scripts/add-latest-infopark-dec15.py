#!/usr/bin/env python3
"""15 Dec 2026: 11 Infopark portal jobs (new-style infopark.in/jobs/<company>/<slug> pages), checked today.

None of them was open on the site: earlier Mozilor, LucidPlus, Ynot and Empress listings had expired,
the rest are new. The portal pages show no posted or closing date, so they are Rolling.
Also writes data/latest-infopark.js, the hand-picked list shown on /infopark-jobs/latest/.
Only details the pages state; empty otherwise.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from datetime import date
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from rules import validate_job  # noqa: E402

spec = importlib.util.spec_from_file_location("prev", ROOT / "scripts" / "add-pixdynamics-and-hr-interns-dec15.py")
prev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prev)

DATA = ROOT / "data" / "jobs-data.js"
EXTRA = ROOT / "data" / "infopark-jobs-data.js"
LATEST = ROOT / "data" / "latest-infopark.js"
TODAY = date(2026, 12, 15)
LOGO = "https://infopark.in/upload_images/company_logos/"
CHECKED = "Checked on infopark.in on 15 Dec 2026. The page shows no posted or closing date."


def ip(slug_company, slug_job, *, id, company, logo, role, location, experience, rng, emp, mode, email,
       subject=None, tags, work, resp=(), req=(), qual="", skills=(), benefits=(), salary="", how="",
       notes="", phone=""):
    url = f"https://infopark.in/jobs/{slug_company}/{slug_job}"
    subj = subject or role
    how_text = how or f"Email your updated resume to {email} with the subject \"{subj}\"."
    return prev.base(
        id=id,
        company=company,
        logo=LOGO + logo if logo else "",
        companyBlurb=f"{company} · {role} · Infopark portal",
        location=location,
        roles=[role],
        experience=experience,
        experienceRange=rng,
        employmentType=emp,
        applyLink=f"mailto:{email}?subject=" + quote(subj),
        source="Infopark",
        verified=True,
        infoparkVerified=True,
        tags=list(tags),
        email=email,
        phone=phone,
        address=location + ", Kerala" if "Bangalore" not in location else "",
        industry="Infopark company",
        companyDetails=f"{company} — listed on the official Infopark jobs portal.",
        workDetails=work,
        workStatus=emp,
        workMode=mode,
        experienceYears=rng,
        salaryRange=salary,
        qualification=qual,
        skills=list(skills),
        requirements=list(req),
        responsibilities=list(resp),
        benefits=list(benefits),
        howToApply=f"{how_text} Official Infopark listing: {url}",
        hiringNotes=(CHECKED + (" " + notes if notes else "")),
        description=work.split(". ")[0].rstrip(".") + ".",
        officialLinks={"infoparkJob": url},
    )


JOBS = [
    ip("saints-masters", "devops-intern-2",
       id="ipv-saints-masters-devops-intern-dec26", company="Saints & Masters",
       logo="Saints_&_Masters-1796981461.webp", role="DevOps Intern", location="Kochi",
       experience="fresher", rng="0–1 years", emp="Internship", mode="Work from office",
       email="careers@saintsandmasters.com", tags=["DevOps", "Cloud", "Internship", "Freshers"],
       work=("We are looking for enthusiastic and motivated DevOps Cloud Interns to join our team. This internship is an "
             "excellent opportunity to gain hands-on experience in cloud platforms, automation, and modern DevOps "
             "practices while working on real-world projects."),
       resp=["Assist in managing and maintaining cloud infrastructure (AWS/Azure/GCP)",
             "Support CI/CD pipeline setup and automation",
             "Monitor system performance and troubleshoot issues",
             "Work with containerization tools like Docker and orchestration tools like Kubernetes",
             "Collaborate with development and operations teams for deployments",
             "Document processes and maintain technical records"],
       req=["Basic understanding of cloud platforms (AWS, Azure, or GCP)",
            "Familiarity with Linux/Unix systems",
            "Knowledge of scripting languages (Python, Bash, or similar)",
            "Understanding of CI/CD concepts",
            "Basic knowledge of Git/version control",
            "Strong problem-solving and willingness to learn",
            "Good to have: exposure to tools like Jenkins, Terraform, Ansible",
            "Good to have: understanding of containers (Docker/Kubernetes)",
            "Good to have: knowledge of networking fundamentals"],
       skills=["AWS", "Azure", "GCP", "Linux", "Python", "Bash", "CI/CD", "Git", "Docker", "Kubernetes"]),

    ip("idatalytics-pvt-ltd", "applied-ai-engineer-fresher-7012032274",
       id="ipv-idatalytics-pvt-ltd-applied-ai-engineer-fresher-dec26", company="iDatalytics Pvt. Ltd.",
       logo="219idatalytics.png", role="Applied AI Engineer (Fresher)", location="Kerala",
       experience="fresher", rng="0–1 years", emp="Full-time", mode="Any",
       email="hr@idatalytics.com", tags=["AI/ML", "Python", "Generative AI", "Freshers"],
       work=("We are hiring passionate freshers with strong Python programming skills and an interest in Artificial "
             "Intelligence, Generative AI, and LLM-based application development. Freshers with relevant academic "
             "projects or internships are encouraged to apply."),
       resp=["Build and test AI-powered applications",
             "Support Generative AI and automation projects",
             "Integrate AI models with software applications",
             "Learn and implement emerging AI technologies"],
       skills=["Python Programming", "AI/ML Fundamentals", "Generative AI & LLMs", "Prompt Engineering",
               "Basic knowledge of RAG & AI Agents", "REST APIs & Database Fundamentals",
               "Strong Logical & Problem-Solving Skills"],
       notes="The listing title also shows the number 7012032274."),

    ip("saints-masters", "security-engineer-trainee",
       id="ipv-saints-masters-security-engineer-trainee-dec26", company="Saints & Masters",
       logo="Saints_&_Masters-1796981461.webp", role="Security Engineer Trainee", location="Bangalore",
       experience="fresher", rng="Fresher", emp="Full-time", mode="Work from office",
       email="careers@saintsandmasters.com", tags=["Cybersecurity", "SOC", "Freshers"],
       work=("We are looking for a proactive and enthusiastic Security Engineer Trainee to join our Security Operations "
             "team. The candidate will support day-to-day security monitoring, incident analysis, threat detection, and "
             "security administration activities while gaining hands-on experience with cybersecurity technologies and "
             "best practices. Listed on the Infopark portal with Bangalore as the location."),
       resp=["Monitor and analyze security alerts and events using security monitoring tools",
             "Perform initial investigation and triage of security incidents and suspicious activities",
             "Analyze phishing emails and recommend appropriate remediation actions",
             "Identify potential security threats and escalate critical incidents when required",
             "Assist in incident response, containment, and remediation activities",
             "Ensure accurate documentation of security incidents, investigations, and resolutions",
             "Follow up on remediation activities and track incident closure",
             "Handle and prioritize information security tickets and service requests",
             "Support vulnerability management and security compliance activities",
             "Assist in implementing and maintaining security controls across the organization",
             "Collaborate with internal teams to strengthen the organization's security posture",
             "Follow security policies, procedures, and industry best practices"],
       req=["Basic understanding of cybersecurity concepts, networking, operating systems, and information security principles",
            "Knowledge of common cyber threats, malware, phishing, and attack methodologies",
            "Strong analytical, troubleshooting, and problem-solving skills",
            "Ability to investigate and correlate security events from multiple sources",
            "Good written and verbal communication skills",
            "Ability to prioritize tasks and work effectively in a team environment",
            "Willingness to learn new technologies and adapt to evolving security challenges",
            "Preferred: basic understanding of Microsoft Sentinel and Microsoft 365 Defender",
            "Preferred: familiarity with security monitoring, incident management, and threat detection concepts",
            "Preferred: exposure to cloud security fundamentals (Azure/AWS)",
            "Preferred: understanding of vulnerability assessment and security best practices",
            "Knowledge of SIEM, EDR, or endpoint security solutions is an added advantage",
            "Preferred certifications: SC-200, AZ-500, CompTIA Security+, or any cybersecurity-related certification"],
       qual="UG: Any Graduate · PG: Any Postgraduate",
       skills=["SIEM", "Microsoft Sentinel", "Microsoft 365 Defender", "EDR", "Incident response"]),

    ip("empress-infotech", "software-engineer-49",
       id="ipv-empress-infotech-software-engineer-dec26", company="Empress InfoTech",
       logo="181Empress_Infotech_Logo_15032016.png", role="Software Engineer", location="Infopark, Kochi",
       experience="experienced", rng="1+ years", emp="Full-time",
       mode="On-site · Infopark Kochi (work from home only for late-night shifts)",
       email="hr@empressinfotech.com", tags=[".NET", "React", "SQL Server", "Software Development"],
       work=("We are seeking a motivated Software Engineer to develop, test, deploy, and support web applications. In "
             "this hands-on role, you will work with engineering and technical teams in India and the United States to "
             "deliver reliable solutions and support customers worldwide. The ideal candidate is comfortable working "
             "with application code, databases, Windows Server, IIS, cloud environments, and production systems. "
             "Work hours: the schedule depends on the role and project and may involve rotational shifts, including "
             "coverage outside regular business hours as part of a 24/7 operation. Standard schedule is five days a "
             "week, 40 working hours; the workday may span 8 to 9 hours depending on breaks."),
       resp=["Analyze application requirements and contribute to solution design and technical implementation",
             "Investigate, document, track, and resolve application, database, server, integration, and performance issues within established service expectations",
             "Develop, enhance, and maintain web applications, APIs, utilities, and automation tools using C#, ASP.NET, Node.js, React, Next.js, and related technologies",
             "Use AI-assisted development tools, such as Claude, GitHub Copilot, and OpenAI tools, to support development and problem-solving",
             "Configure, deploy, upgrade, monitor, and maintain applications hosted on Windows Server, IIS, cloud platforms, and on-premises environments",
             "Perform functional, integration, performance, and usability testing to help ensure application quality and reliability",
             "Write and optimize SQL queries, stored procedures, scripts, and other database objects in Microsoft SQL Server",
             "Develop and support integrations using REST APIs, JSON, XML, webhooks, and third-party services",
             "Prepare technical documentation, deployment instructions, troubleshooting guides, and implementation notes",
             "Collaborate with other engineers, managers and customers"],
       req=["Bachelor’s degree in Computer Science, Information Technology, Engineering, or a related field",
            "Experience in software development, application implementation, or technical support",
            "Programming experience with C#, .NET, React, or similar technologies",
            "Experience with SQL queries and relational databases, preferably Microsoft SQL Server",
            "Experience with Windows Server, IIS, and application deployment",
            "Ability to troubleshoot application, database, server, web service, and network-related issues",
            "Familiarity with AWS, Azure, or other cloud platforms",
            "Strong analytical and problem-solving skills",
            "Excellent written and verbal communication skills in English",
            "Ability to collaborate with global teams and interact professionally with customers"],
       qual="Bachelor’s degree in Computer Science, Information Technology, Engineering, or a related field",
       skills=["C#", "ASP.NET", ".NET", "Node.js", "React", "Next.js", "SQL Server", "IIS"],
       how=("Email your resume to hr@empressinfotech.com with the subject \"Software Engineer\" and include: "
            "1) your experience in IT/Software, 2) current location, 3) notice period required to join if selected, "
            "4) current remuneration and expected salary.")),

    ip("mozilor-technologies-pvt-ltd", "ai-search-agentic-growth-specialist-llm-seo",
       id="ipv-mozilor-technologies-pvt-ltd-ai-search-agentic-growth-specialist-dec26",
       company="Mozilor Technologies Pvt. Ltd.", logo="510Logo for website (1).png",
       role="AI Search & Agentic Growth Specialist (LLM SEO)", location="Infopark, Kerala",
       experience="experienced", rng="3+ years", emp="", mode="",
       email="careers@mozilor.com", tags=["SEO", "AI", "Growth", "Marketing"],
       work=("The role is for CookieYes and has two halves: AI search visibility (getting CookieYes recommended, cited "
             "and integrated across LLM surfaces such as ChatGPT, Claude, Gemini, Perplexity, Copilot and Google AI "
             "Overviews) and agentic automation (building AI workflows that let a small growth team operate like a "
             "much larger one). The portal lists location, experience and work mode as not specified; the "
             "description asks for 3+ years."),
       resp=["Own CookieYes’s visibility in AI search: ChatGPT, Claude, Gemini, Perplexity, Copilot and Google AI Overviews; define how it is measured, then improve it",
             "Build the measurement layer for LLM visibility: prompt sets, share-of-voice tracking, citation monitoring and competitor benchmarking",
             "Run generative engine optimisation in practice: content structure, entity and schema markup, extractable formatting and freshness signals",
             "Identify which third-party sources LLMs cite in the category, and work with content, PR and partnerships to earn placement in them",
             "Work with product and partnerships on distribution inside AI ecosystems, including MCP servers, connector directories and plugin marketplaces, and on integrations with AI website builders",
             "Build agentic workflows for the growth team: competitor and regulation monitoring, content research and briefing pipelines, review and approval flows, reporting automation and internal tooling",
             "Evaluate and integrate AI tooling across the growth stack, and set the guardrails for automation and quality checks",
             "Keep the traditional SEO fundamentals intact: technical health, internal linking and topical authority",
             "Report on AI-sourced traffic, assisted signups and share of voice"],
       req=["3+ years in SEO, content strategy or growth engineering, with demonstrable recent work on AI search, GEO, AEO or LLM visibility",
            "Hands-on experience building agentic workflows or automations with tools such as n8n, Zapier, Make, LangChain, or direct API and MCP integrations",
            "Working knowledge of prompt engineering and LLM behaviour, including retrieval, grounding, citation patterns and hallucination",
            "Solid technical SEO foundation: crawling, indexing, structured data, site architecture and Core Web Vitals",
            "Comfort writing scripts in Python or JavaScript to pull APIs, parse results and build a monitoring job",
            "The instinct to build measurement before making claims",
            "Clear written communication",
            "Good to have: experience with MCP servers, AI connector directories or plugin marketplace listings",
            "Good to have: familiarity with AI visibility tools such as Ahrefs Brand Radar, Profound or Peec AI",
            "Good to have: background in B2B SaaS, developer tooling or a technical product category",
            "Good to have: experience with digital PR or link earning",
            "Good to have: understanding of privacy and compliance as a subject area"],
       skills=["SEO", "GEO / AEO", "Prompt engineering", "n8n", "Zapier", "LangChain", "Python", "JavaScript"],
       how="Email your resume to careers@mozilor.com."),

    ip("scasys-software-solutions-private-limited", "uiux-developer-fresher",
       id="ipv-scasys-software-solutions-uiux-developer-fresher-dec26",
       company="Scasys Software Solutions Private Limited",
       logo="Scasys_Software_Solutions_Private_Limited-1791787516.png", role="UI/UX Developer (Fresher)",
       location="Koratty Infopark, Thrissur", experience="fresher", rng="Fresher (0–1 year)", emp="Full-time",
       mode="On-site", email="jobs@scasystech.com", tags=["UI/UX", "Frontend", "React", "Freshers"],
       work=("We are looking for a creative and enthusiastic UI/UX Developer with a basic understanding of UI/UX design "
             "and frontend development. The candidate will be involved in designing and developing user-friendly, "
             "responsive websites and web-based application interfaces."),
       resp=["Assist in designing modern, user-friendly website and web application interfaces",
             "Convert UI designs into responsive frontend code",
             "Develop and maintain frontend interfaces for websites and web-based applications",
             "Work on website layouts, reusable components, and UI improvements",
             "Ensure responsive design and cross-browser compatibility",
             "Collaborate with the design and development teams"],
       req=["Basic knowledge of UI/UX principles and website design",
            "Basic knowledge of HTML, CSS, and JavaScript",
            "Familiarity with React.js or Angular",
            "Understanding of responsive web design",
            "Candidates with internship experience in React.js or Angular will be given preference",
            "Basic knowledge of Figma or other UI design tools is an added advantage",
            "Practical experience in frontend development through academic or personal projects is an added advantage"],
       skills=["HTML", "CSS", "JavaScript", "React.js", "Angular", "Figma"],
       how="Share your updated resume at jobs@scasystech.com."),

    ip("lucidplus", "business-development-associate-trainee-2",
       id="ipv-lucidplus-business-development-associate-trainee-dec26", company="LucidPlus Infotech Pvt Ltd",
       logo="95LucidPlus_logo.png", role="Business Development Associate – Trainee",
       location="Infopark, Thrissur", experience="fresher", rng="0–6 months", emp="Full-time", mode="On-site",
       email="career@lucidplus.com", tags=["Business Development", "Sales", "Non IT", "Freshers"],
       work=("We are seeking a motivated and enthusiastic Sales & Business Development Trainee to assist with lead "
             "generation, market research, client engagement, and sales activities. This entry-level position is ideal "
             "for fresh graduates looking to develop their skills and build a career in IT sales, business development, "
             "and client relationship management. Career growth and remuneration revisions will be based on individual "
             "performance."),
       resp=["Lead generation & prospect research: identify potential clients, target companies, industries and key decision-makers, and maintain prospect databases",
             "Client outreach & engagement through emails, LinkedIn and phone calls, with regular follow-ups",
             "Lead identification & qualification: understand client requirements, budgets and timelines, and share qualified leads with the Sales/Business Development Manager",
             "Sales coordination & support: schedule client meetings and prepare presentations, proposals, quotations and other sales documents",
             "CRM management & reporting: maintain customer information, sales activities and lead records, and prepare periodic reports",
             "Market research & analysis: research industry trends, potential markets, competitors and business opportunities"],
       req=["Good communication and interpersonal skills",
            "Self-motivated with a positive and target-oriented approach",
            "Strong research, listening, and analytical skills",
            "Ability to maintain professional client relationships and follow-ups",
            "Interest in technology, sales, and business development",
            "Positive attitude towards challenges and rejection",
            "Willingness to learn, adapt, and take responsibility",
            "Bachelor's or Master's degree in Business Administration, Commerce, Marketing, Management, IT, or any related field",
            "Fresh graduates are welcome to apply"],
       qual="Bachelor's or Master's degree in Business Administration, Commerce, Marketing, Management, IT, or any related field"),

    ip("codedesign-technologies-pvt-ltd", "creative-digital-marketer-video-graphic-content",
       id="ipv-codedesign-technologies-creative-digital-marketer-dec26", company="CodeDesign Technologies Pvt Ltd",
       logo="420Codedesign.jpg", role="Creative Digital Marketer (Video & Graphic Content)", location="Infopark, Kochi",
       experience="fresher", rng="Fresher / up to 1 year", emp="Full-time", mode="In person",
       email="hr@codedesign.in", tags=["Digital Marketing", "Graphic Design", "Video Editing", "Non IT", "Freshers"],
       work=("We are looking for a creative and enthusiastic Digital Marketer with skills in graphic design and video "
             "content creation. The candidate will be responsible for creating engaging digital content, promotional "
             "creatives, social media posters, reels and software demonstration videos to strengthen our brand "
             "presence and marketing initiatives. Location on the portal: Cochin."),
       resp=["Design professional social media posters, banners and promotional creatives",
             "Create short-form videos, Instagram Reels and promotional videos",
             "Develop software explainer videos and product feature demonstrations",
             "Design brochures, presentations and other digital marketing materials",
             "Create engaging content for LinkedIn, Instagram and Facebook",
             "Support digital marketing campaigns and brand communication",
             "Work independently while ensuring creativity, quality and timely delivery"],
       req=["Strong creative and graphic design skills",
            "Good video editing and content creation skills",
            "Knowledge of social media trends and digital marketing",
            "Ability to create engaging visual content",
            "Good understanding of branding and visual communication",
            "Ability to work independently and meet deadlines",
            "Mandatory: portfolio showcasing previous poster designs and video creations",
            "Freshers with exceptional creative skills and a strong portfolio are welcome; up to 1 year of relevant experience preferred",
            "Bachelor's degree preferred; Diploma in Multimedia, Graphic Design or related fields is an added advantage"],
       qual="Graduate / Diploma in Multimedia or Design preferred",
       benefits=["Opportunity to work with a growing technology company",
                 "Hands-on exposure to software marketing and product promotions",
                 "Opportunity to explore creative ideas and develop professional skills"],
       how="Email your resume and portfolio to hr@codedesign.in."),

    ip("dee-and-lee-services", "business-development-social-media-intern",
       id="ipv-dee-and-lee-services-business-development-social-media-intern-dec26", company="Dee and Lee Services",
       logo="Dee_and_Lee_Services-1755340443.jpg", role="Business Development & Social Media (Intern)",
       location="Infopark, Cherthala", experience="fresher", rng="0–1 years", emp="Internship", mode="Hybrid",
       email="hr_talent@deeandlee.com", subject="Application – Business Development & Social Media Intern",
       tags=["Business Development", "Social Media", "Internship", "Non IT", "Freshers"],
       work=("Dee and Lee Limited is offering a 3-to-6-month internship for a sharp, commercially minded BA, BBA or MBA "
             "graduate to work directly with the core team at InfoPark Cherthala on global client acquisition and "
             "brand growth: international B2B outreach across India, the UK, Europe, the US and Canada, institutional "
             "partnerships for its EdTech platform Abhivrddhi, and its social media presence. This is an unpaid "
             "internship; high-performing interns will be considered for a full-time offer."),
       resp=["International B2B outreach: research and connect with decision-makers across global markets for software and AI solutions",
             "EdTech partnerships: build relationships with coaching institutes in India to drive institutional adoption of Abhivrddhi",
             "Client presentations & pipeline: coordinate discovery calls, lead product walkthroughs and maintain structured follow-ups",
             "Social media & brand: plan, publish and manage content across social platforms while monitoring engagement and growth"],
       req=["Education: BBA or MBA graduate (recent graduates are welcome)",
            "Communication: fluent, confident spoken and written English suited for international client conversations",
            "Presentation skills: strong public speaking ability, comfortable presenting online or in person",
            "Social media: practical experience managing business social accounts and creating engaging content"],
       qual="BBA or MBA graduate (the role summary also mentions BA)",
       benefits=["Unpaid internship for an initial 3 to 6 months",
                 "High-performing interns will be considered for a full-time job offer after the internship"],
       notes="Unpaid internship (3–6 months)."),

    ip("millennium-infologic", "3d-designer",
       id="ipv-millennium-infologic-3d-designer-dec26", company="Millennium InfoLogic",
       logo="440Infologic-PNG.png", role="3D Designer", location="Infopark, Kakkanad, Kochi",
       experience="both", rng="0–2 years", emp="Full-time", mode="Rotational shift (day and night)",
       email="hr@millinfo.net", tags=["3D Modelling", "Design", "Freshers"],
       work=("Millennium Infologic is hiring 3D Designers for 3D Modelling positions and is seeking talented and "
             "enthusiastic individuals with a passion for 3D Modelling and a willingness to develop their skills. "
             "The role involves rotational shifts, including both day and night shifts. Comprehensive training will "
             "be provided. Freshers are welcome to apply."),
       req=["Preference for candidates who have completed courses in 3D Animation and have a strong interest in 3D Modelling",
            "Proficiency in any 3D software application is an added advantage",
            "Willing to work with industry-standard tools such as Autodesk, NetFabb, Meshmixer and 3Ds Max (training provided)",
            "Applicants from other design backgrounds are welcome if keen on a career in 3D Modelling",
            "Willing to work rotational day and night shifts"],
       skills=["Autodesk", "NetFabb", "Meshmixer", "3Ds Max"],
       salary="₹21,000 per month (starting CTC)",
       how="Share your profile/resume at hr@millinfo.net."),

    ip("ynot-infosolutions", "graphic-designer-trainee",
       id="ipv-ynot-infosolutions-graphic-designer-trainee-dec26", company="Ynot Infosolutions",
       logo="439Ynot_Infosolutions_logo.png", role="Graphic Designer Trainee", location="Infopark, Thrissur",
       experience="both", rng="Fresher / 6 months – 1 year", emp="Full-time", mode="On-site",
       email="hr@ynotinfo.com", subject="Graphic Designer Trainee Application",
       tags=["Graphic Design", "Design", "Freshers"],
       work=("We are looking for a creative and enthusiastic Graphic Designer Trainee to join our team. The candidate "
             "should have a passion for branding, promotional designs, and creating visually attractive content that "
             "improves brand awareness and visibility."),
       resp=["Design social media posts, posters, banners, and advertisements",
             "Create promotional creatives for marketing campaigns, offers, and events",
             "Design branding materials such as logos, brochures, flyers, and business cards",
             "Maintain brand consistency in colours, fonts, and visual identity",
             "Create engaging designs to improve brand visibility",
             "Make design changes based on feedback",
             "Stay updated with the latest design trends"],
       req=["Good knowledge of Adobe Photoshop and Illustrator",
            "Familiarity with Canva is an added advantage",
            "Understanding of colours, typography, and layout",
            "Creativity and attention to detail",
            "Ability to work in a team and meet deadlines",
            "Freshers with a good design portfolio can apply",
            "Candidates who have completed a graphic design internship are welcome",
            "Candidates with 6 months to 1 year of experience are preferred",
            "A design portfolio is mandatory"],
       qual="Diploma or Degree in Graphic Design or a related field",
       skills=["Adobe Photoshop", "Illustrator", "Canva"],
       how="Email your resume and portfolio to hr@ynotinfo.com with the subject \"Graphic Designer Trainee Application\"."),
]


def write_latest() -> None:
    if LATEST.exists():
        return  # now holds several lists (latest, hr); edit it by hand
    payload = {
        "updated": "2026-12-15",
        "title": "Latest Infopark Jobs",
        "ids": [j["id"] for j in JOBS],
    }
    LATEST.write_text(
        "/* Hand-picked list for /infopark-jobs/latest/. Replace ids (newest batch) and the date for each reel. */\n"
        "window.IPD_LATEST_INFOPARK = " + json.dumps(payload, indent=2, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )


def main() -> None:
    for job in JOBS:
        errs = [i for i in validate_job(job, TODAY) if i["severity"] == "error"]
        if errs:
            raise SystemExit(f"{job['id']}: {errs}")
    n = prev.insert(DATA, "var JOBS = [\n", JOBS)
    print(f"Added {n} jobs to jobs-data.js")
    if EXTRA.exists():
        m = prev.insert(EXTRA, "INFOPARK_VERIFIED_JOBS = [\n", JOBS)
        print(f"Added {m} jobs to infopark-jobs-data.js")
    write_latest()
    print(f"Wrote {LATEST.relative_to(ROOT)} ({len(JOBS)} ids)")


if __name__ == "__main__":
    main()
