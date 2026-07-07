public with sharing class ExamController {

    public ExamController() {
    }

    public without sharing class GuestAccessHandler {
        public Id createContactAndReturn(String firstName, String lastName, String email) {
            Contact newContact = new Contact();
            newContact.FirstName = firstName;
            newContact.LastName = lastName;
            newContact.Email = email;
            newContact.Exam_Registrant__c = true;
            insert newContact;
            return newContact.Id;
        }

        

    }

    @AuraEnabled(cacheable=true)
    public static Exam_Config__c getExamConfig(Id examConfigId) {
        return [SELECT Id, Duration_Minutes__c, Exam_Name__c FROM Exam_Config__c WHERE Id = :examConfigId];
    }

    @AuraEnabled(cacheable=false)
    public static List<Question__c> getRandomQuestions(Id examConfigId) {
        Exam_Config__c config = [
            SELECT Id, Number_Of_Questions__c
            FROM Exam_Config__c
            WHERE Id = :examConfigId
        ];
        Integer numberNeeded = Integer.valueOf(config.Number_Of_Questions__c);

       List<Question__c> allQuestions = [
            SELECT Id, Question_Text__c, Question_Type__c,
                   (SELECT Id, Answer_Text__c FROM Answers__r)
            FROM Question__c
        ];
        Integer totalQuestions = allQuestions.size();

        Set<Integer> chosenPositions = new Set<Integer>();
        while (chosenPositions.size() < numberNeeded && chosenPositions.size() < totalQuestions) {
            Double randomDecimal = Math.random();
            Integer randomPosition = Integer.valueOf(randomDecimal * totalQuestions);
            chosenPositions.add(randomPosition);
        }

        List<Question__c> selectedQuestions = new List<Question__c>();
        for (Integer position : chosenPositions) {
            selectedQuestions.add(allQuestions[position]);
        }

        return selectedQuestions;
    }

    @AuraEnabled
    public static Id createContact(String firstName, String lastName, String email) {
        GuestAccessHandler handler = new GuestAccessHandler();
        return handler.createContactAndReturn(firstName, lastName, email);
    }

    @AuraEnabled
    public static Decimal submitExam(Id examConfigId, String answersJson, Id contactId, Integer totalQuestions) {
        Map<Id, List<Id>> studentAnswersMap = (Map<Id, List<Id>>) JSON.deserialize(
            answersJson, Map<Id, List<Id>>.class
        );

        List<Id> questionIds = new List<Id>(studentAnswersMap.keySet());
        List<Question__c> questions = [
            SELECT Id, (SELECT Id, Is_Correct__c FROM Answers__r)
            FROM Question__c
            WHERE Id IN :questionIds
        ];

        Integer correctCount = 0;
        List<Map<String, Object>> graded = new List<Map<String, Object>>();

        for (Question__c q : questions) {
            Set<Id> correctAnswerIds = new Set<Id>();
            for (Answer__c a : q.Answers__r) {
                if (a.Is_Correct__c) correctAnswerIds.add(a.Id);
            }

            Set<Id> studentPicked = new Set<Id>(studentAnswersMap.get(q.Id));
            Boolean isFullyCorrect = (studentPicked.size() == correctAnswerIds.size())
                                       && correctAnswerIds.containsAll(studentPicked);
            if (isFullyCorrect) correctCount = correctCount + 1;

            graded.add(new Map<String, Object>{
                'questionId'  => q.Id,
                'selectedIds' => String.join(studentAnswersMap.get(q.Id), ';'),
                'isCorrect'   => isFullyCorrect
            });
        }

        Decimal scorePercent = (totalQuestions == null || totalQuestions == 0)
            ? 0
            : (Decimal.valueOf(correctCount) / totalQuestions * 100).setScale(2, System.RoundingMode.HALF_UP);

        EventBus.publish(new Exam_Submission__e(
            Contact_Id__c     = String.valueOf(contactId),
            Exam_Config_Id__c = String.valueOf(examConfigId),
            Score__c          = scorePercent,
            Graded_Json__c    = JSON.serialize(graded)
        ));

        return scorePercent;
    }
}