import { LightningElement } from 'lwc';
import createContact from '@salesforce/apex/ExamController.createContact';

export default class ExamRegistration extends LightningElement {
    firstName = '';
    lastName = '';
    email = '';
    isRegistered = false;
    newContactId;

    handleFirstNameChange(event) {
        this.firstName = event.target.value;
    }

    handleLastNameChange(event) {
        this.lastName = event.target.value;
    }

    handleEmailChange(event) {
        this.email = event.target.value;
    }

    handleRegister() {
        createContact({
            firstName: this.firstName,
            lastName: this.lastName,
            email: this.email
        })
            .then(result => {
                this.newContactId = result;
                this.isRegistered = true;

                this.dispatchEvent(new CustomEvent('registered', {
                    detail: { contactId: result },
                    bubbles: true,
                    composed: true
                }));
            })
            .catch(error => {
                console.log('Registration error: ' + JSON.stringify(error));
            });
    }
}