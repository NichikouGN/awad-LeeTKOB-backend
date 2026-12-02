#include <cctype>
#include <iostream>
#include <stack>
#include <string>

using namespace std;

int precedence(char op) { return op == '*' || op == '/' ? 2 : 1; }

int main() {
    string expression;
    getline(cin, expression);
    stack<char> operators;
    bool first = true;
    auto emit = [&](const string& token) {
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
                   isdigit(static_cast<unsigned char>(expression[i]))) ++i;
            emit(expression.substr(start, i - start));
        } else if (islower(static_cast<unsigned char>(ch))) {
            emit(string(1, ch));
            ++i;
        } else if (ch == '(') {
            operators.push(ch);
            ++i;
        } else if (ch == ')') {
            while (operators.top() != '(') {
                emit(string(1, operators.top()));
                operators.pop();
            }
            operators.pop();
            ++i;
        } else {
            while (!operators.empty() && operators.top() != '(' &&
                   precedence(operators.top()) >= precedence(ch)) {
                emit(string(1, operators.top()));
                operators.pop();
            }
            operators.push(ch);
            ++i;
        }
    }
    while (!operators.empty()) {
        emit(string(1, operators.top()));
        operators.pop();
    }
    cout << '\n';
}
