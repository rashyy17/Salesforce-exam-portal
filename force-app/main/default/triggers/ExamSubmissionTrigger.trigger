trigger ExamSubmissionTrigger on Exam_Submission__e (after insert) {
    List<Exam_Attempt__c> attempts = new List<Exam_Attempt__c>();
    for (Exam_Submission__e evt : Trigger.new) {
        attempts.add(new Exam_Attempt__c(
            Contact__c = evt.Contact_Id__c,
            Exam_Config__c = evt.Exam_Config_Id__c,
            Score__c = evt.Score__c,
            Start_Time__c = System.now(),
            Completion_Status__c = 'Completed'
        ));
    }
    insert attempts;   // one DML for all attempts

    List<Response__c> responses = new List<Response__c>();
    for (Integer i = 0; i < Trigger.new.size(); i++) {
        Id attemptId = attempts[i].Id;   // insert preserves order, so index i lines up
        for (Object o : (List<Object>) JSON.deserializeUntyped(Trigger.new[i].Graded_Json__c)) {
            Map<String, Object> g = (Map<String, Object>) o;
            responses.add(new Response__c(
                Exam_Attempt__c = attemptId,
                Question__c = (String) g.get('questionId'),
                Selected_Answer_IDs__c = (String) g.get('selectedIds'),
                Is_Correct__c = (Boolean) g.get('isCorrect')
            ));
        }
    }
    insert responses;   // one DML for all responses
}