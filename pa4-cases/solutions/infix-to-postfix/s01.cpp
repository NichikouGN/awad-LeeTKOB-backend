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
        while (!isEmpty()) {
            pop();
        }
    }

    void push(char value) { head = new Node{value, head}; }
    void pop() {
        Node* old = head;
        head = head->next;
        delete old;
    }
    char top() const { return head->value; }
    bool isEmpty() const { return head == nullptr; }
};

int precedence(char op) {
    if (op == '*' || op == '/') return 2;
    return 1;
}

int main() {
    string expression;
    getline(cin, expression);
    Stack operators;
    bool first = true;
    auto print = [&](const string& token) {
        if (!first) cout << ' ';
        cout << token;
        first = false;
    };

    for (size_t i = 0; i < expression.size();) {
        char ch = expression[i];
        if (isspace(static_cast<unsigned char>(ch))) {
            ++i;
        } else if (isdigit(static_cast<unsigned char>(ch))) {
            size_t start = i;
            while (i < expression.size() &&
                   isdigit(static_cast<unsigned char>(expression[i]))) {
                ++i;
            }
            print(expression.substr(start, i - start));
        } else if (islower(static_cast<unsigned char>(ch))) {
            print(string(1, ch));
            ++i;
        } else if (ch == '(') {
            operators.push(ch);
            ++i;
        } else if (ch == ')') {
            while (operators.top() != '(') {
                print(string(1, operators.top()));
                operators.pop();
            }
            operators.pop();
            ++i;
        } else {
            while (!operators.isEmpty() && operators.top() != '(' &&
                   precedence(operators.top()) >= precedence(ch)) {
                print(string(1, operators.top()));
                operators.pop();
            }
            operators.push(ch);
            ++i;
        }
    }

    while (!operators.isEmpty()) {
        print(string(1, operators.top()));
        operators.pop();
    }
    cout << '\n';
}
