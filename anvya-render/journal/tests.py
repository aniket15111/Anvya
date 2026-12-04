import re
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client, TestCase


class AccountFlow(TestCase):
    def follow_email(self):
        link = re.search(r'http://testserver(/\S+)',mail.outbox[-1].body).group(1)
        return self.client.get(link)['Location']

    def test_signup_journal_logout_and_reset(self):
        email = 'tester@example.com'
        password = 'Example-first-pass-877'
        self.assertEqual(self.client.get('/api/account').status_code,401)
        self.client.post('/signup/',{'email':email.upper()})
        self.assertFalse(get_user_model().objects.get(email=email).is_active)
        path = self.follow_email()
        self.assertEqual(self.client.post(path,{'new_password1':password,'new_password2':password}).status_code,302)
        self.client.post('/login/',{'username':email.upper(),'password':password})
        self.assertEqual(self.client.get('/api/account').json()['email'],email)
        self.assertContains(self.client.get('/'),'logoutForm')
        payload = {'version':None,'journal':{'profile':{},'meals':[],'shopping':[]}}
        self.assertEqual(self.client.put('/api/account',payload,content_type='application/json').status_code,200)
        self.assertEqual(self.client.put('/api/account',payload,content_type='application/json').status_code,409)
        second = Client()
        second.force_login(get_user_model().objects.create_user('other@example.com'))
        self.assertIsNone(second.get('/api/account').json()['journal'])
        self.client.post('/logout/')
        self.assertEqual(self.client.get('/api/account').status_code,401)
        self.client.post('/password/forgot/',{'email':email})
        new = 'Example-new-pass-966'
        self.client.post(self.follow_email(),{'new_password1':new,'new_password2':new})
        self.assertFalse(self.client.login(username=email,password=password))
        self.assertTrue(self.client.login(username=email,password=new))
        self.assertEqual(self.client.get('/api/account').json()['version'],1)
