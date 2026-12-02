#include <cctype>
#include <iostream>
#include <string>

using namespace std;

class Stack {
    struct Node {
        char value;
        Node* next;
    };
    Node* head = nullptr;

public:
    ~Stack() {
        while (!empty()) pop();
    }
    void push(char value) { head = new Node{value, head}; }
    void pop() {
        Node* node = head;
        head = head->next;
        delete node;
    }
    char top() const { return head->value; }
    bool empty() const { return head == nullptr; }
};

int priority(char op) { return op == '*' || op == '/' ? 2 : 1; }

int main() {
    string expression;
    getline(cin, expression);
    Stack operators;
    bool first = true;
    auto write = [&](const string& token) {
        if (!first) cout << ' ';
        cout << token;
        first = false;
    };

    for (size_t i = 0; i < expression.size();) {
        const char ch = expression[i];
        if (isspace(static_cast<unsigned char>(ch))) {
            ++i;
        } else if (isdigit(static_cast<unsigned char>(ch))) {
            size_t start = i;
            while (i < expression.size() &&
                   isdigit(static_cast<unsigned char>(expression[i]))) ++i;
            write(expression.substr(start, i - start));
        } else if (islower(static_cast<unsigned char>(ch))) {
            write(string(1, ch));
            ++i;
        } else if (ch == '(') {
            operators.push(ch);
            ++i;
        } else if (ch == ')') {
            while (operators.top() != '(') {
                write(string(1, operators.top()));
                operators.pop();
            }
            operators.pop();
            ++i;
        } else {
            while (!operators.empty() && operators.top() != '(' &&
                   priority(operators.top()) >= priority(ch)) {
                write(string(1, operators.top()));
                operators.pop();
            }
            operators.push(ch);
            ++i;
        }
    }
    while (!operators.empty()) {
        write(string(1, operators.top()));
        operators.pop();
    }
    cout << '\n';
}
