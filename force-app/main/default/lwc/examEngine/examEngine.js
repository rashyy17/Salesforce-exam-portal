import { LightningElement,api } from 'lwc';
import getRandomQuestions from '@salesforce/apex/ExamController.getRandomQuestions';
import getExamConfig from '@salesforce/apex/ExamController.getExamConfig';
import submitExam from '@salesforce/apex/ExamController.submitExam';
export default class ExamEngine extends LightningElement {
    questions = [];
     @api examConfigId;
    currentIndex = 0;
    studentAnswers = new Map();
    secondsRemaining = 0;
    timerInterval;
    examFinished = false;
    submitConfirmed = false;
finalScore = 0;
@api contactId; 
    connectedCallback() {
        getExamConfig({ examConfigId: this.examConfigId })
            .then(configResult => {
                this.secondsRemaining = configResult.Duration_Minutes__c * 60;
                return getRandomQuestions({ examConfigId: this.examConfigId });
            })
            .then(questionsResult => {
                this.questions = questionsResult;
                this.startTimer();
            })
            .catch(error => {
                console.log('Error: ' + JSON.stringify(error));
            });
    }

    startTimer() {
        this.timerInterval = setInterval(() => {
            if (this.secondsRemaining > 0) {
                this.secondsRemaining = this.secondsRemaining - 1;
            } else {
                clearInterval(this.timerInterval);
                this.doSubmit();   // auto-submit — no warning gate
            }
        }, 1000);
    }

    get timerDisplay() {
        const minutes = Math.floor(this.secondsRemaining / 60);
        const seconds = this.secondsRemaining % 60;
        return minutes + ':' + (seconds < 10 ? '0' + seconds : seconds);
    }

    handleSubmit() {
        // First click with blanks: arm the warning and stop. Second click submits.
        if (this.unansweredCount > 0 && !this.submitConfirmed) {
            this.submitConfirmed = true;
            return;
        }
        this.doSubmit();
    }

    doSubmit() {
        let plainObject = {};
        this.studentAnswers.forEach((value, key) => {
            plainObject[key] = Array.from(value);
        });
        const answersJson = JSON.stringify(plainObject);

        submitExam({
            examConfigId: this.examConfigId,
            answersJson: answersJson,
            contactId: this.contactId,
            totalQuestions: this.questions.length   // authoritative denominator
        })
            .then(result => {
                this.finalScore = result;
                this.examFinished = true;
            })
            .catch(error => {
                console.log('Submit error: ' + JSON.stringify(error));
            });
    }

get isPassed() {
    return this.finalScore >= 65;
}
get answeredCount() {
        let n = 0;
        this.studentAnswers.forEach(set => { if (set.size > 0) n++; });
        return n;
    }

    get unansweredCount() {
        return this.questions.length - this.answeredCount;
    }

    get showUnansweredWarning() {
        return this.submitConfirmed && this.unansweredCount > 0;
    }

    disconnectedCallback() {
        clearInterval(this.timerInterval);
    }

    handleAnswerChange(event) {
        const questionId = this.currentQuestion.Id;
        const answerId = event.target.dataset.id;
        const isChecked = event.target.checked;

        if (this.isSingleChoice) {
            this.studentAnswers.set(questionId, new Set([answerId]));
        } else {
            let currentSet = this.studentAnswers.get(questionId) || new Set();
            if (isChecked) {
                currentSet.add(answerId);
            } else {
                currentSet.delete(answerId);
            }
            this.studentAnswers.set(questionId, currentSet);
        }
    }

    get currentQuestion() {
        return this.questions[this.currentIndex];
    }

    get currentIndexDisplay() {
        return this.currentIndex + 1;
    }

    get totalQuestions() {
        return this.questions.length;
    }

    get hasQuestions() {
        return this.questions.length > 0;
    }

    get isSingleChoice() {
        return this.currentQuestion.Question_Type__c === 'Single';
    }

    get isFirstQuestion() {
        return this.currentIndex === 0;
    }

    get isLastQuestion() {
        return this.currentIndex === this.questions.length - 1;
    }
    
    handlePrevious() {
        if (this.currentIndex > 0) {
            this.currentIndex = this.currentIndex - 1;
        }
    }

    handleNext() {
        if (this.currentIndex < this.questions.length - 1) {
            this.currentIndex = this.currentIndex + 1;
        }
    }
    get currentAnswers() {
    const q = this.currentQuestion;
    if (!q || !q.Answers__r) {
        return [];
    }
    const selected = this.studentAnswers.get(q.Id) || new Set();
    return q.Answers__r.map(a => ({
        Id: a.Id,
        Answer_Text__c: a.Answer_Text__c,
        checked: selected.has(a.Id)
    }));
}

}