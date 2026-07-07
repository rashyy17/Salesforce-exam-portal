import { LightningElement, api } from 'lwc';

export default class ExamPortal extends LightningElement {
    @api examConfigId;
    isRegistered = false;
    contactId;

    handleRegistered(event) {
        this.contactId = event.detail.contactId;
        this.isRegistered = true;
    }
}