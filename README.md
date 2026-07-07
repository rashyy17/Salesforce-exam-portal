# Salesforce Exam Portal

A public, self-service online examination portal built on Salesforce Experience Cloud.
Unauthenticated visitors register, take a randomized, timed multiple-choice exam, and
receive an instant pass/fail score. Every attempt and response is recorded in Salesforce
for trainers.

Built as a capstone project for MTX IT Consulting Services.

## Architecture

- **Front end** — Lightning Web Components on a public Experience Cloud (LWR) site:
  - `examPortal` — container; shows registration, then the exam engine
  - `examRegistration` — captures name/email, creates a Contact
  - `examEngine` — loads questions, runs the timer, tracks/restores answers, submits
- **Server** — Apex:
  - `ExamController` — config/question retrieval, Contact creation, grading, event publishing
  - `ExamSubmissionTrigger` — persists Exam Attempt + Responses in a trusted system context
- **Integration** — `Exam_Submission__e` platform event carries the graded result from the
  guest transaction to the trigger.

### Why the Platform Event?

Salesforce's Secure Guest User Record Access model blocks a guest user from writing records
that reference other records (an Exam Attempt's Contact lookup fails with
`INSUFFICIENT_ACCESS_ON_CROSS_REFERENCE_ENTITY`). Rather than widening guest access, the
privileged writes are delegated to a platform event trigger that runs as the **Automated
Process** system user. The guest transaction only grades and publishes; the score returns
synchronously while record persistence happens asynchronously in a trusted context.

## Data model

| Object | Purpose | Key relationships |
|--------|---------|-------------------|
| `Exam_Config__c` | Defines an exam (duration, question count) | — |
| `Question__c` | A quiz question (Single/Multiple) | parent of Answer |
| `Answer__c` | An answer option (`Is_Correct__c`) | master-detail → Question |
| `Exam_Attempt__c` | One sitting of an exam | lookups → Contact, Exam_Config |
| `Response__c` | A student's answer to one question | master-detail → Attempt; lookup → Question |
| `Contact` | The registrant | referenced by Attempt |

## Deploy to a new org

Source-controlled metadata:

```bash
sf project deploy start --source-dir force-app
```

### Manual setup NOT captured in metadata

These must be configured by hand after deploying (org-level config or Experience Cloud
settings that don't fully serialize to source):

1. **Create the Experience Cloud (LWR) site** and place the `examPortal` component on its page.
2. **Contact org-wide default → Private** (Setup → Sharing Settings). Required for the
   Contact guest sharing rule to be creatable. *(Note: only needed for the earlier
   direct-access approach; the final platform-event design does not depend on it.)*
3. **Guest profile permissions** (Public Access Settings):
   - Object: Create on Contact; Read on Question, Exam_Config, Exam_Attempt, Response
   - Create on the `Exam_Submission__e` platform event (off by default for all profiles)
   - Field-level security: edit access to Contact `Email`, `Name`, `Exam_Registrant__c`
   - Apex class access: `ExamController`
4. **Guest sharing rules** for Question and Exam_Config (grant guest Read).
5. **Set the exam** — in Experience Builder, select `examPortal` and set the
   **Exam Config ID** property to a valid `Exam_Config__c` record Id, then **Publish** the site.
6. **Seed data** — create Exam_Config, Question, and Answer records (a sample Apex seed
   script can be run via Developer Console → Execute Anonymous).

## Notes

- Grading is server-side; the answer key (`Is_Correct__c`) is never sent to the browser.
- Score is computed out of the total questions delivered (unanswered = incorrect).
- Multiple-choice grading requires the exact correct set (all correct, nothing extra).
